# Path Dotize
<p align="center">
	<a href="https://typescriptlang.org">
		<img alt="TypeScript" src="https://badgen.net/badge/icon/typescript?icon=typescript&label">
	</a>
	<a href="https://github.com/webKrafters/path-dotize/actions">
		<img alt="GitHub Workflow Status" src="https://img.shields.io/github/actions/workflow/status/webKrafters/path-dotize/test.yml">
	</a>
	<a href="https://coveralls.io/github/webKrafters/path-dotize">
		<img alt="coverage" src="https://img.shields.io/coveralls/github/webKrafters/path-dotize">
	</a>
	<img alt="NPM" src="https://img.shields.io/npm/l/@webkrafters/path-dotize">
	<img alt="Maintenance" src="https://img.shields.io/maintenance/yes/2032">
	<img src="https://img.shields.io/badge/minzipped size-1.95%20kB-blue"
		alt="minzipped size"
		data-src="https://img.shields.io/badge/minzipped size-{wk-badge-encode-size}-blue"
	>
	<a href="https://www.npmjs.com/package/@webKrafters/path-dotize">
		<img alt="Downloads" src="https://img.shields.io/npm/dt/@webkrafters/path-dotize.svg">
	</a>
	<img alt="GitHub package.json version" src="https://img.shields.io/github/package-json/v/webKrafters/path-dotize?color=blue">
</p>

Converts object path strings, integers, or token arrays into a single canonical dot-separated path string—or into a structured\
`    `**`{ value, tokens }`**\
pair with full support for quoted keys, non-integer bracket keys, and `Symbol` segments.

**Install:**\
`npm i -S @webkrafters/path-dotize`\
**Retired:** `npm i -S path-dotize`

---

## Basic Usage (`dotize(...)`)

```ts
import dotize from '@webkrafters/path-dotize';
// Named import also available: import { dotize } from '@webkrafters/path-dotize';

dotize( 'matrix.1.1' );
// => 'matrix.1.1'

dotize( 'matrix[2].0' );
// => 'matrix.2.0'

dotize( 'address' );
// => 'address'

dotize( 'registered.timezone' );
// => 'registered.timezone'

dotize( 'tags[4]' );
// => 'tags.4'

dotize( 'matrix[0][1]' );
// => 'matrix.0.1'

dotize( 0 );
// => '0'

dotize([
    'foo',
    'bar',
    'baz',
    'toc'
]);
// => 'foo.bar.baz.toc'
```

## Quoted Keys, Non-Integer Brackets & Whitespaces

• **Quoted dot segments** ("..." or '...') preserve inner dots, brackets, and spaces as a single key.

• **Non-integer bracket segments** ([user-id], ["p.q"]) stay bracketed in canonical dot notation, while integer indices ([33], [-1], ["99"]) normalize to plain dot segments.

• **Surrounding whitespaces** are allowed string path argument for client's DX. Whitespace outside quotes is trimmed automatically for cleaner readability.

```ts
dotize( 'a . b [ user-id ] [ 33 ] [ -1 ] . c' );
// => 'a.b.[user-id].33.-1.c'

dotize( 'a.b."x.y".c' );
// => 'a.b."x.y".c'

dotize( "a.b.'x.y'.c" );
// => "a.b.'x.y'.c"

dotize( 'a.b["p.q"].c' );
// => 'a.b.["p.q"].c'

dotize( [ 'a', 'b[0]', 2, 'c' ] );
// => 'a."b[0]".2.c'
```

## Symbol Keys (`Symbol(...)` & `SymbolFor(...)`)

Both registered global symbols **`SymbolFor(key)`** and local symbols **`Symbol(description)`** are supported in dot notation, bracket notation, or as live symbol instances in token arrays:

```ts
dotize( 'user[SymbolFor(app.id)].profile.Symbol(meta)' );
// => 'user.SymbolFor(app.id).profile.Symbol(meta)'

const LOCAL_META = Symbol( 'meta' );
const GLOBAL_ID = Symbol.for( 'app.id' );

dotize([ 'user', GLOBAL_ID, 'profile', LOCAL_META ]);
// => 'user.SymbolFor(app.id).profile.Symbol(meta)'
```

## Tokenized Output (`dotizeWithTokens(...)`)

Use **`dotizeWithTokens(path, options?)`** to retrieve both the canonical value string and the resolved tokens array in a single pass. value and tokens are two-way lossless ***(dotize(tokens) === value)***:

```ts
import { dotizeWithTokens } from '@webkrafters/path-dotize';

dotizeWithTokens( 'a.b[user-id][33][-1].c' );
// => {
//   tokens: [ 'a', 'b', '[user-id]', '33', '-1', 'c' ],
//   value: 'a.b.[user-id].33.-1.c'
// }

dotizeWithTokens( 'user[SymbolFor(app.id)].items[2]' );
// => {
//   tokens: [ 'user', Symbol.for('app.id'), 'items', '2' ]
//   value: 'user.SymbolFor(app.id).items.2'
// }
```

## Numeric Tokens Option (`dotizeWithTokens(...,{numericTokens: true})`)

Pass **`{ numericTokens: true }`** to emit integer segments as number primitives instead of strings in tokens:

```ts
dotizeWithTokens( 'a.0.b[7][-1]."42"["99"].c', { numericTokens: true } );
// => {
//   value: 'a.0.b.7.-1.42.99.c',
//   tokens: [ 'a', 0, 'b', 7, -1, 42, 99, 'c' ]
// }
```

**Caveat:** The **`numericTokens`** option does not apply to -0 and unsafe integers. These are treated as invalid integer keys.

```ts
const value = 'a.9007199254740993.b';
dotizeWithTokens( value, { numericTokens: true } );
// => {
// 	tokens: [ 'a', '9007199254740993', 'b' ],
//	value
// };
dotize([ 'a', '9007199254740993', 'b' ]);
// => value;
```

```ts
const pPath = 'a[-0].b';
dotizeWithTokens( pPath, { numericTokens: true } );
// => {
// 	tokens: [ 'a', '[-0]', 'b' ],
// 	value: 'a.[-0].b'
// };
dotize([ 'a', '[-0]', 'b' ]);
// => 'a.[-0].b'
```

## Validation Errors

• **`TypeError`:** Thrown when path is not a string, boxed String, safe integer, or array of valid path tokens (string | String | number | symbol).

• **`SyntaxError`:** Thrown on malformed path syntax, including leading dots (.a), trailing dots (a.), consecutive dots (a..b), empty array tokens (['a', '', 'b']), or unclosed quotes, brackets, or Symbol( expressions.

# License
MIT
