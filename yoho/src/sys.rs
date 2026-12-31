//! The disk. A real one, or a pretend one in memory for the browser demo.

#[cfg(not(target_arch = "wasm32"))]
mod real {
    use std::fs::{self, File, OpenOptions};
    use std::io::{self, Read, Write};
    use std::path::{Path, PathBuf};

    pub struct Log {
        file: File,
        map: Option<memmap2::Mmap>,
    }

    fn options() -> OpenOptions {
        let mut o = OpenOptions::new();
        o.read(true).append(true).create(true);
        o
    }

    impl Log {
        pub fn open(path: &Path) -> io::Result<Log> {
            Ok(Log { file: options().open(path)?, map: None })
        }

        /// A second handle for the writer, so reads never wait for the drive.
        pub fn writer(&self) -> io::Result<Writer> {
            Ok(Writer { file: self.file.try_clone()? })
        }

        /// The first `end` bytes, mapped once and again only after the log has grown past it.
        pub fn view(&mut self, end: usize) -> io::Result<&[u8]> {
            if end == 0 {
                return Ok(&[]);
            }
            if self.map.as_ref().map_or(true, |m| m.len() < end) {
                self.map = None;
                // Safe while the lock is held: the log is only ever added to.
                self.map = Some(unsafe { memmap2::Mmap::map(&self.file)? });
            }
            let map = self.map.as_ref().unwrap();
            map.get(..end).ok_or_else(|| io::ErrorKind::UnexpectedEof.into())
        }

        pub fn read_all(&mut self) -> io::Result<Vec<u8>> {
            self.map = None;
            let mut all = Vec::new();
            let mut file = &self.file;
            io::Seek::seek(&mut file, io::SeekFrom::Start(0))?;
            file.read_to_end(&mut all)?;
            Ok(all)
        }

        pub fn truncate(&mut self, end: u64) -> io::Result<()> {
            self.map = None;
            self.file.set_len(end)
        }

        /// Length, time of last change and file number: enough to know it is the same log.
        pub fn stamp(&self) -> io::Result<(u64, u64, u64)> {
            let meta = self.file.metadata()?;
            let when = meta.modified()?.duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_nanos() as u64);
            #[cfg(unix)]
            let number = std::os::unix::fs::MetadataExt::ino(&meta);
            #[cfg(not(unix))]
            let number = 0;
            Ok((meta.len(), when, number))
        }
    }

    pub struct Writer {
        file: File,
    }

    #[cfg(test)]
    impl From<File> for Writer {
        fn from(file: File) -> Writer {
            Writer { file }
        }
    }

    impl Writer {
        /// Adds the bytes and waits for the drive. On a Mac, Rust's sync_data is F_FULLFSYNC.
        pub fn append(&mut self, bytes: &[u8]) -> io::Result<()> {
            self.file.write_all(bytes)?;
            self.file.sync_data()
        }
    }

    pub struct Lock(#[allow(dead_code)] File);

    pub fn lock(path: &Path) -> io::Result<Option<Lock>> {
        let file = options().open(path)?;
        match file.try_lock() {
            Ok(()) => Ok(Some(Lock(file))),
            Err(fs::TryLockError::WouldBlock) => Ok(None),
            Err(fs::TryLockError::Error(e)) => Err(e),
        }
    }

    /// The real file, so a symlink or a change of folder cannot lead elsewhere.
    pub fn real_path(path: &Path) -> io::Result<PathBuf> {
        match fs::canonicalize(path) {
            Ok(found) => Ok(found),
            Err(e) if e.kind() == io::ErrorKind::NotFound => {
                let folder = path.parent().filter(|p| !p.as_os_str().is_empty()).unwrap_or(Path::new("."));
                let name = path.file_name().ok_or(io::ErrorKind::InvalidInput)?;
                Ok(fs::canonicalize(folder)?.join(name))
            }
            Err(e) => Err(e),
        }
    }

    /// A new or renamed file is only safe once its folder is on disk too.
    pub fn sync_dir(path: &Path) -> io::Result<()> {
        #[cfg(unix)]
        File::open(path.parent().unwrap_or(Path::new(".")))?.sync_all()?;
        let _ = path;
        Ok(())
    }

    /// Writes a new file beside `like`, readable by whoever could read `like`.
    pub fn write_new(path: &Path, like: &Path, bytes: &[u8], sync: bool) -> io::Result<()> {
        let mut file = File::create(path)?;
        file.set_permissions(fs::metadata(like)?.permissions())?;
        file.write_all(bytes)?;
        if sync {
            file.sync_all()?;
        }
        Ok(())
    }

    pub fn rename(from: &Path, to: &Path) -> io::Result<()> {
        fs::rename(from, to)
    }

    pub type Map = memmap2::Mmap;

    pub fn map(path: &Path) -> io::Result<Map> {
        unsafe { memmap2::Mmap::map(&File::open(path)?) }
    }
}

#[cfg(target_arch = "wasm32")]
mod pretend {
    use std::cell::RefCell;
    use std::collections::HashMap;
    use std::io;
    use std::path::{Path, PathBuf};

    thread_local!(static DISK: RefCell<HashMap<PathBuf, Vec<u8>>> = RefCell::default());

    pub fn read_file(path: &Path) -> Vec<u8> {
        DISK.with(|d| d.borrow().get(path).cloned().unwrap_or_default())
    }

    pub fn write_file(path: &Path, bytes: Vec<u8>) {
        DISK.with(|d| d.borrow_mut().insert(path.into(), bytes));
    }

    pub struct Log {
        path: PathBuf,
        held: Vec<u8>,
    }

    impl Log {
        pub fn open(path: &Path) -> io::Result<Log> {
            Ok(Log { path: path.into(), held: read_file(path) })
        }
        pub fn writer(&self) -> io::Result<Writer> {
            Ok(Writer { path: self.path.clone() })
        }
        pub fn view(&mut self, end: usize) -> io::Result<&[u8]> {
            if self.held.len() < end {
                self.held = read_file(&self.path);
            }
            self.held.get(..end).ok_or_else(|| io::ErrorKind::UnexpectedEof.into())
        }
        pub fn read_all(&mut self) -> io::Result<Vec<u8>> {
            Ok(read_file(&self.path))
        }
        pub fn truncate(&mut self, end: u64) -> io::Result<()> {
            self.held = read_file(&self.path);
            self.held.truncate(end as usize);
            write_file(&self.path, self.held.clone());
            Ok(())
        }
        pub fn stamp(&self) -> io::Result<(u64, u64, u64)> {
            Ok((read_file(&self.path).len() as u64, 0, 0))
        }
    }

    pub struct Writer {
        path: PathBuf,
    }

    impl Writer {
        pub fn append(&mut self, bytes: &[u8]) -> io::Result<()> {
            DISK.with(|d| d.borrow_mut().entry(self.path.clone()).or_default().extend_from_slice(bytes));
            Ok(())
        }
    }

    pub struct Lock;
    pub fn lock(_: &Path) -> io::Result<Option<Lock>> {
        Ok(Some(Lock))
    }
    pub fn real_path(path: &Path) -> io::Result<PathBuf> {
        Ok(path.into())
    }
    pub fn sync_dir(_: &Path) -> io::Result<()> {
        Ok(())
    }
    pub fn write_new(path: &Path, _: &Path, bytes: &[u8], _: bool) -> io::Result<()> {
        write_file(path, bytes.to_vec());
        Ok(())
    }
    pub fn rename(from: &Path, to: &Path) -> io::Result<()> {
        let bytes = read_file(from);
        write_file(to, bytes);
        DISK.with(|d| d.borrow_mut().remove(from));
        Ok(())
    }
    pub type Map = Vec<u8>;
    pub fn map(path: &Path) -> io::Result<Map> {
        DISK.with(|d| d.borrow().get(path).cloned()).ok_or_else(|| io::ErrorKind::NotFound.into())
    }
}

#[cfg(target_arch = "wasm32")]
pub use pretend::*;
#[cfg(not(target_arch = "wasm32"))]
pub use real::*;
