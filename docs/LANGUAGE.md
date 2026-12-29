# The language

Say what you want. `ask` reads, `tell` changes. On the command line, `yoho` works
out which you meant.

```text
save pan with kind ios and stars 5
change pan with stars 4
get pan
where kind is ios sort by stars highest first
show title and stars where stars over 3
count where kind is web
forget pan
forget where stars under 2
tidy up
```

## Changing things

| Say | It does |
|---|---|
| `save name with field value, field value` | Writes a document. An old one under that name is replaced. |
| `change name with field value` | Changes those fields and keeps the rest. |
| `forget name` | Deletes it. |
| `forget where ...` | Deletes every match. `forget everything` empties the database. |
| `tidy up` | Drops old lines from the file. |

`add` and `put` mean `save`. `delete` and `remove` mean `forget`.
`city.name Vancouver` saves a name inside a city.

## Asking

Start with everything. Each step takes the answer so far. It runs in the order you read it.

| Step | It does |
|---|---|
| `where field is value` | Keeps what passes. Join tests with `and`, `or`. `and` binds first. |
| `follow field` | Goes to the documents this field names. |
| `linked by field` | Goes to the documents whose field names these. |
| `sort by field` | Orders them. Add `highest first` to flip it. Missing values go last. |
| `first 5` | Stops after five. |
| `show a, b` | Keeps only these fields. |
| `count` | Says how many. |

`show` and `count` can also lead: `count where kind is ios`. A name on its own,
like `get pan`, fetches that document. `then`, commas and a full stop are welcome
and change nothing.

A test can say `is`, `is not`, `over`, `under`, `at least`, `at most`, `has` or
`is one of`. The signs `= != < > <= >=` work too.

## Values

- A bare word is text: `kind is ios`. Quote it if it has spaces or is one of the
  language's words: `title is "First Snow"`.
- Numbers, `yes`, `no`, `nothing` and lists like `[rock, bc]` are what they look like.
- A link is a field holding a name, or a list of names. No schema, no join table.
- A missing field is `nothing`. Comparing the wrong kinds is no, never an error.

## Text from other people

Never paste it into the sentence. Pass it in by name, and it is only ever a value:

```rust
db.ask_with("where name is $who", &[("who", typed.into())])?;
```

## The same question, three ways

```sql
SELECT p.title FROM poems p JOIN people a ON p.author = a.id
WHERE a.name = 'Ada' AND p.stars > 3 ORDER BY p.stars DESC LIMIT 5;
```

```cypher
MATCH (a:Person {name: 'Ada'})<-[:AUTHOR]-(p:Poem) WHERE p.stars > 3
RETURN p.title ORDER BY p.stars DESC LIMIT 5
```

```text
where name is Ada, linked by author, where stars over 3,
sort by stars highest first, first 5, show title
```

## What it cannot do yet

No "follow as far as it goes". No sums, averages or groups. No brackets in
`where`. An answer holds one end of a link, not both side by side.
