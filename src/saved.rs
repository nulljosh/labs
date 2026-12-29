//! Closing leaves the index beside the log as a hash table, so the next open reads neither:
//! a key is looked up in the table where it lies, and its record is checked as it is read.
//! The log stays the only truth: if anything disagrees, it is read again from the top.

use crate::sys;
use std::collections::BTreeMap;
use std::path::Path;

// mark, log length, checksum, time, file number, slots, keys
const HEAD: usize = 4 + 8 + 4 + 8 + 8 + 4 + 4;
const TABLE: usize = HEAD + 4; // the header has its own checksum, then come the slots
const ENTRY: usize = 8 + 4 + 4 + 4; // record start, length, checksum, key length

pub struct Saved {
    data: sys::Map,
    pub check: u32,
    pub stamp: (u64, u64, u64),
    slots: usize,
    keys: usize,
}

fn u32_at(data: &[u8], at: usize) -> Option<u32> {
    Some(u32::from_le_bytes(data.get(at..at + 4)?.try_into().ok()?))
}

fn u64_at(data: &[u8], at: usize) -> Option<u64> {
    Some(u64::from_le_bytes(data.get(at..at + 8)?.try_into().ok()?))
}

impl Saved {
    /// None if there is none, or it is empty, cut short or not ours.
    pub fn open(path: &Path) -> Option<Saved> {
        let data = sys::map(path).ok()?;
        if data.get(..4)? != b"yoh3" || u32_at(&data, HEAD)? != crc32fast::hash(data.get(..HEAD)?) {
            return None;
        }
        let slots = u32_at(&data, 32)? as usize;
        if !slots.is_power_of_two() {
            return None;
        }
        Some(Saved {
            stamp: (u64_at(&data, 4)?, u64_at(&data, 16)?, u64_at(&data, 24)?),
            check: u32_at(&data, 12)?,
            keys: u32_at(&data, 36)? as usize,
            slots,
            data,
        })
    }

    // The record and key of the entry at `at`.
    fn entry(&self, at: usize) -> Option<(u64, u32, u32, &[u8])> {
        let length = u32_at(&self.data, at + 16)? as usize;
        let name = self.data.get(at + ENTRY..(at + ENTRY).checked_add(length)?)?;
        Some((u64_at(&self.data, at)?, u32_at(&self.data, at + 8)?, u32_at(&self.data, at + 12)?, name))
    }

    /// (record start, length, checksum)
    pub fn find(&self, key: &str) -> Option<(u64, u32, u32)> {
        let mut slot = crc32fast::hash(key.as_bytes()) as usize & (self.slots - 1);
        for _ in 0..self.slots {
            // a rotten table must not go round for ever
            let at = u32_at(&self.data, TABLE + 4 * slot)? as usize;
            if at == 0 {
                break;
            }
            let (start, size, check, name) = self.entry(at)?;
            if name == key.as_bytes() {
                return Some((start, size, check));
            }
            slot = (slot + 1) & (self.slots - 1);
        }
        None
    }

    /// The whole table is as it was written.
    pub fn sound(&self) -> bool {
        let end = self.data.len().saturating_sub(4);
        u32_at(&self.data, end) == Some(crc32fast::hash(&self.data[..end]))
    }

    pub fn load(&self) -> Option<BTreeMap<String, (u64, u32)>> {
        let mut at = TABLE + 4 * self.slots;
        let mut pairs = Vec::with_capacity(self.keys);
        for _ in 0..self.keys {
            let (start, size, _, name) = self.entry(at)?;
            pairs.push((String::from_utf8(name.to_vec()).ok()?, (start, size)));
            at += ENTRY + name.len();
        }
        Some(pairs.into_iter().collect()) // already in key order, so this is quick
    }
}

/// None if the log is too big for the table.
pub fn pack(index: &BTreeMap<String, (u64, u32)>, log: &[u8], stamp: (u64, u64, u64)) -> Option<Vec<u8>> {
    let slots = (2 * index.len() + 1).next_power_of_two(); // under half full
    let mut table = vec![0u32; slots];
    let mut entries = Vec::new();
    for (key, &(start, size)) in index {
        let mut slot = crc32fast::hash(key.as_bytes()) as usize & (slots - 1);
        while table[slot] != 0 {
            slot = (slot + 1) & (slots - 1);
        }
        table[slot] = u32::try_from(TABLE + 4 * slots + entries.len()).ok()?;
        entries.extend_from_slice(&start.to_le_bytes());
        entries.extend_from_slice(&size.to_le_bytes());
        let record = log.get(start as usize..start as usize + size as usize)?;
        entries.extend_from_slice(&crc32fast::hash(record).to_le_bytes());
        entries.extend_from_slice(&(key.len() as u32).to_le_bytes());
        entries.extend_from_slice(key.as_bytes());
    }
    let mut data = b"yoh3".to_vec();
    data.extend_from_slice(&(log.len() as u64).to_le_bytes());
    data.extend_from_slice(&crc32fast::hash(log).to_le_bytes());
    data.extend_from_slice(&stamp.1.to_le_bytes());
    data.extend_from_slice(&stamp.2.to_le_bytes());
    data.extend_from_slice(&u32::try_from(slots).ok()?.to_le_bytes());
    data.extend_from_slice(&u32::try_from(index.len()).ok()?.to_le_bytes());
    let head = crc32fast::hash(&data);
    data.extend_from_slice(&head.to_le_bytes());
    table.iter().for_each(|slot| data.extend_from_slice(&slot.to_le_bytes()));
    data.extend_from_slice(&entries);
    let all = crc32fast::hash(&data);
    data.extend_from_slice(&all.to_le_bytes());
    Some(data)
}
