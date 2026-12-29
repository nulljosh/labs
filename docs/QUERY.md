# The query language

Start with every document. Each step takes the answer so far and narrows it,
follows a link from it or reshapes it. You read it in the order it runs.

```python
db.query("""
    where name = $who
    | <- author
    | where stars > 3
    | sort stars desc
    | limit 5
    | select title, stars
""", who="Ada")
```

## The whole language

| Step | What it does |
|---|---|
| `where test` | Keeps what passes. Join tests with `and`, `or`. `and` binds first. |
| `-> field` | Goes to the documents this field names. |
| `<- field` | Goes to the documents whose field names these. |
| `sort field` | Orders by a field. Add `desc` to reverse. Missing values go last. |
| `limit n` | Stops after `n`. |
| `select a, b` | Keeps only these fields. Ends a query. |
| `count` | Says how many. Ends a query. |

A test is `field op value`, with `=` `!=` `<` `<=` `>` `>=` `in` `has`.

- A field can reach inside: `city.name`. `_key` is the document's own key.
- A link is a field holding a key, or a list of keys. No schema, no join table.
- A value is text, a number, `true`, `false`, `null`, a list or a `$name` passed in.
  A `$name` is never read as query text, so typed input cannot change a query.
- A missing field is `null`. Comparing the wrong kinds is false, never an error.
- A query never changes data. Writing is `put` and `put_all`.

To sort by two fields, sort twice, the minor one first.

## What we learned from other languages

| Language | Worth taking | Where it hurts | In Yoho |
|---|---|---|---|
| SQL | Words everyone knows | Written in a different order than it runs. Nothing for following a key. `NULL` has three-valued logic | The words, not the order |
| Pipe SQL, PRQL, KQL, jq | One step feeds the next | jq gets cryptic | The shape of the language |
| Cypher, GQL | Links drawn as arrows | Patterns are a second language. GQL is about as big as SQL-92 | `->` and `<-` |
| SPARQL | One shape, the triple, fits any data | Wordy | Nothing yet |
| Gremlin | Builds up like code | You spell out the walk | Steps that say what, not how |
| Datalog | Recursion in a few lines | "Not" and totals get subtle. Many dialects | Nothing yet |
| MongoDB | Dot paths. Queries are data | Braces and `$` operators. `$where` runs JavaScript | Dot paths, safe values |
| GraphQL | Ask for the shape you want | Made for APIs, not databases | `select` |
| EdgeQL, SurrealQL | Links instead of joins | More to learn. EdgeQL needs a schema | A link is an ordinary field |
| CQL | Honest about what is fast | Rigid | An index or a scan, nothing hidden |
| Redis | One call does one thing | Little to query with | `put` and `get` stay plain calls |

The same question, three ways:

```sql
SELECT p.title FROM poems p JOIN people a ON p.author = a.id
WHERE a.name = 'Ada' AND p.stars > 3 ORDER BY p.stars DESC LIMIT 5;
```

```cypher
MATCH (a:Person {name: 'Ada'})<-[:AUTHOR]-(p:Poem) WHERE p.stars > 3
RETURN p.title ORDER BY p.stars DESC LIMIT 5
```

```
where name = "Ada" | <- author | where stars > 3 | sort stars desc | limit 5 | select title
```

## What it cannot do yet

No "follow as far as it goes". No sums, averages or groups. No brackets in
`where`. An answer holds one end of a link, not both side by side.

## Reading

- [Pipe syntax in SQL](https://www.vldb.org/pvldb/vol17/p4051-shute.pdf)
- [Against SQL](https://scattered-thoughts.net/writing/against-sql)
- [Troubles with nulls](https://www.vldb.org/pvldb/vol15/p2613-guagliardo.pdf)
- [What Cypher patterns cannot say](https://drops.dagstuhl.de/storage/00lipics/lipics-vol328-icdt2025/html/LIPIcs.ICDT.2025.36/LIPIcs.ICDT.2025.36.html)
- [Pattern matching in GQL](https://www.vldb.org/pvldb/vol18/p1798-libkin.pdf)
- [PRQL](https://prql-lang.org)
- [EdgeQL](https://docs.geldata.com/learn/edgeql)
- [SurrealQL](https://surrealdb.com/blog/a-look-at-surrealql-and-how-it-differs-from-postgresql)
- [Datalog and recursive queries](https://www.nowpublishers.com/article/DownloadEBook/DBS-017)
- [Injection in NoSQL](https://owasp.org/www-project-web-security-testing-guide/stable/4-Web_Application_Security_Testing/07-Input_Validation_Testing/05.6-Testing_for_NoSQL_Injection)
