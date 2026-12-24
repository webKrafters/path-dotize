export type PathToken = string | symbol;
export type NumericPathToken = string | number | symbol;
export type PathInput = string | String | number | Array<NumericPathToken | String>;

export interface DotizeOptions {
	numericTokens?: boolean;
}

export interface DotizedPathInfo<T extends NumericPathToken = PathToken> {
	tokens: Array<T>;
	value: string;
}

/** Converts brackets and special key segments into canonical dot notation */
export function dotize( path: Array<NumericPathToken | String> ): string;
export function dotize( path: number ): string;
export function dotize( path: string | String ): string;
export function dotize( path: PathInput ): string {
	return dotizeWithTokens( path ).value;
}

/**
 * Single-pass path tokenizer and canonicalizer supporting:
 * - Fast zero-copy path for clean dot-separated strings (`a.b.c`)
 * - Dot & bracket notation with optional whitespace (`a . b [ 33 ]`)
 * - Non-integer bracket keys (`a.b[user-id].c` -> value `a.b.[user-id].c`, token `'[user-id]'`)
 * - Single & double quoted keys (`a."b.c".d` -> token `'"b.c"'`; `a["b.c"].d` -> token `'["b.c"]'`)
 * - Registered & unregistered symbols (`SymbolFor(...)`, `Symbol(...)`, live `symbol`s in arrays)
 * - Opt-in `numericTokens: true` to emit integer segments as `number` in `tokens`
 */
export function dotizeWithTokens(
	path: PathInput,
	options: { numericTokens: true }
): DotizedPathInfo<NumericPathToken>;
export function dotizeWithTokens(
	path: PathInput,
	options?: DotizeOptions
): DotizedPathInfo<PathToken>;
export function dotizeWithTokens(
	path: PathInput,
	options?: DotizeOptions
): DotizedPathInfo<NumericPathToken> {
	const numericTokens = options?.numericTokens === true;
	const raw = path instanceof String ? path.valueOf() : path;

	if ( typeof raw === 'string' ) {
		return parsePathString( raw, numericTokens );
	}
	if ( Number.isSafeInteger( raw ) ) {
		const str = `${ raw }`;
		return {
			tokens: [ numericTokens ? ( raw as number ) : str ],
			value: str
		};
	}
	if ( Array.isArray( raw ) ) {
		const len = raw.length;
		if ( len === 0 ) {
			return { tokens: [], value: '' };
		}

		const tokens: Array<NumericPathToken> = [];
		let canonicalValue = '';

		for ( let i = 0; i < len; i++ ) {
			const segment = raw[ i ] instanceof String ? raw[ i ].valueOf() : raw[ i ];
			if ( typeof segment === 'symbol' ) {
				tokens.push( segment );
				canonicalValue = appendCanonical( canonicalValue, formatSymbolLabel( segment ) );
				continue;
			}
			if ( typeof segment !== 'string' && !Number.isSafeInteger( segment ) ) {
				throw new TypeError( 'Expected path array elements to be strings, safe integers, or symbols.' );
			}
			if ( typeof segment === 'number' ) {
				const strNum = `${ segment }`;
				tokens.push( numericTokens ? segment : strNum );
				canonicalValue = appendCanonical( canonicalValue, strNum );
				continue;
			}
			if ( segment.trim().length === 0 ) {
				emitSyntaxError( 'Empty path token', String( raw ) );
			}
			if ( hasLeadingDot( segment ) ) {
				emitSyntaxError( 'Leading dot in path token', segment );
			}
			if ( hasTrailingDot( segment ) ) {
				emitSyntaxError( 'Trailing dot in path token', segment );
			}
			canonicalValue = emitSegment( segment, numericTokens, tokens, canonicalValue, true );
		}
		return { tokens, value: canonicalValue };
	}

	throw new TypeError( 'Expected path to be a string, safe integer, or array of path tokens.' );
}

export default dotize;

/* -------------------------------------------------------------------------- */
/* Reusable Inlineable Helpers                                                */
/* -------------------------------------------------------------------------- */

function emitSyntaxError( reason: string, raw: String ): never;
function emitSyntaxError( reason: string, raw: string ): never;
function emitSyntaxError( reason: string, raw: any ): never {
	throw new SyntaxError( `${ reason } in property path: ${ raw }` );
}

function hasLeadingDot( str: String ): boolean;
function hasLeadingDot( str: string ): boolean;
function hasLeadingDot( str: any ): boolean {
	let i = 0;
	const len = str.length;
	while ( i < len && str.charCodeAt( i ) <= 32 ) { i++; }
	return i < len && str.charCodeAt( i ) === 46;
}

function hasTrailingDot( str: String ): boolean;
function hasTrailingDot( str: string ): boolean;
function hasTrailingDot( str: any ): boolean  {
	let i = str.length - 1;
	while ( i >= 0 && str.charCodeAt( i ) <= 32 ) { i--; }
	return i >= 0 && str.charCodeAt( i ) === 46;
}

function appendCanonical( current: string, label: string ): string {
	return current.length > 0 ? `${ current }.${ label }` : label;
}

/** Resolves a symbol expression, integer key, or plain/array segment and appends to `tokens` + `canonicalValue`. */
function emitSegment(
	segment: string,
	numericTokens: boolean,
	tokens: Array<NumericPathToken>,
	canonicalValue: string,
	quotePlainForArray: boolean
): string;
function emitSegment(
	segment: String,
	numericTokens: boolean,
	tokens: Array<NumericPathToken>,
	canonicalValue: string,
	quotePlainForArray: boolean
): string;
function emitSegment(
	segment: any,
	numericTokens: boolean,
	tokens: Array<NumericPathToken>,
	canonicalValue: string,
	quotePlainForArray: boolean
): string {
	const symParsed = tryParseSymbolExpr( segment );
	if ( symParsed !== null ) {
		tokens.push( symParsed.sym );
		return appendCanonical( canonicalValue, symParsed.label );
	}
	if ( numericTokens && isIntegerKey( segment ) ) {
		tokens.push( +segment );
		return appendCanonical( canonicalValue, segment );
	}
	tokens.push( segment );
	return appendCanonical(
		canonicalValue,
		quotePlainForArray ? formatQuotedLabel( segment, '"' ) : segment
	);
}

function isIntegerKey( str: string ): boolean {
	const len = str.length;
	if ( len === 0 ) { return false; }
	let i = 0;
	if ( str.charCodeAt( 0 ) === 45 ) {
		if ( len === 1 ) { return false; }
		i = 1;
	}
	if ( len - i === 1 ) {
		const c = str.charCodeAt( i );
		return c >= 48 && c <= 57;
	}
	const first = str.charCodeAt( i );
	if ( first < 49 || first > 57 ) { return false; }
	for ( i++; i < len; i++ ) {
		const c = str.charCodeAt( i );
		if ( c < 48 || c > 57 ) { return false; }
	}
	return true;
}

function isBracketedString( str: string ): boolean {
	return str.length >= 2 && str[ 0 ] === '[' && str[ str.length - 1 ] === ']';
}

function isQuotedString( str: string ): boolean {
	return str.length >= 2 &&
		( str[ 0 ] === '"' || str[ 0 ] === "'" ) &&
		str[ str.length - 1 ] === str[ 0 ];
}

function needsQuoting( key: string ): boolean {
	for ( let i = 0, len = key.length; i < len; i++ ) {
		const c = key.charCodeAt( i );
		if ( c <= 32 || ( CHAR_FLAGS[ c ] & QUOTE_REQUIRED ) !== 0 ) {
			return true;
		}
	}
	return key.length === 0;
}

function formatQuotedLabel( key: string, quoteChar: string ): string {
	if ( isQuotedString( key ) || isBracketedString( key ) ) { return key; }
	return needsQuoting( key ) ? `${ quoteChar }${ key }${ quoteChar }` : key;
}

function formatSymbolLabel( sym: symbol ): string {
	const globalKey = Symbol.keyFor( sym );
	return globalKey !== undefined
		? `SymbolFor(${ globalKey })`
		: `Symbol(${ sym.description ?? '' })`;
}

function tryParseSymbolExpr( expr: string ): { sym: symbol; label: string } | null {
	if ( expr.charCodeAt( 0 ) === 83 && expr.endsWith( ')' ) ) {
		if ( expr.startsWith( 'SymbolFor(' ) ) {
			const desc = expr.slice( 10, -1 );
			return {
				sym: Symbol.for( desc ),
				label: `SymbolFor(${ desc })`
			};
		}
		if ( expr.startsWith( 'Symbol(' ) ) {
			const desc = expr.slice( 7, -1 );
			return {
				sym: Symbol( desc || undefined ),
				label: `Symbol(${ desc })`
			};
		}
	}
	return null;
}

/**
 * Fast-path check for already-canonical plain dot paths (`a.b.c`) with no brackets,
 * quotes, whitespace, leading/trailing/double dots, or `Symbol(...)` expressions.
 */
function tryFastPlainPath( raw: string ): DotizedPathInfo<string> | null {
	const len = raw.length;
	if ( raw.charCodeAt( 0 ) === 46 || raw.charCodeAt( len - 1 ) === 46 ) {
		return null;
	}
	let prevDot = true;
	for ( let i = 0; i < len; i++ ) {
		const c = raw.charCodeAt( i );
		if ( c <= 32 || ( CHAR_FLAGS[ c ] & PLAIN_DISALLOWED ) !== 0 ) {
			return null;
		}
		if ( c === 46 ) {
			if ( prevDot ) { return null; }
			prevDot = true;
		} else {
			prevDot = false;
		}
	}
	return {
		tokens: raw.split( '.' ),
		value: raw
	};
}

function parsePathString(
	raw: string,
	numericTokens: boolean
): DotizedPathInfo<NumericPathToken> {
	const len = raw.length;
	if ( len === 0 ) {
		return { tokens: [], value: '' };
	}

	if ( !numericTokens ) {
		const fast = tryFastPlainPath( raw );
		if ( fast !== null ) { return fast; }
	}

	const tokens: Array<NumericPathToken> = [];
	let canonicalValue = '';
	let i = 0;

	while ( i < len ) {
		let dotCount = 0;
		while ( i < len && ( raw.charCodeAt( i ) <= 32 || raw.charCodeAt( i ) === 46 ) ) {
			if ( raw.charCodeAt( i ) === 46 ) { dotCount++; }
			i++;
		}
		if ( dotCount > 0 && canonicalValue.length === 0 ) {
			emitSyntaxError( 'Leading dot', raw );
		}
		if ( i >= len ) {
			if ( dotCount > 0 ) {
				emitSyntaxError( 'Trailing dot', raw );
			}
			break;
		}
		if ( dotCount > 1 ) {
			emitSyntaxError( 'Consecutive dots', raw );
		}

		const ch = raw[ i ];

		// 1. Dot-level quoted segment: "foo.bar" or 'foo.bar' (or integer "42" / '42')
		if ( ch === '"' || ch === "'" ) {
			const quote = ch;
			const closeIdx = raw.indexOf( quote, i + 1 );
			if ( closeIdx === -1 ) {
				emitSyntaxError( `Unclosed ${ quote } quote`, raw );
			}
			const inner = raw.slice( i + 1, closeIdx );
			if ( isIntegerKey( inner ) ) {
				tokens.push( numericTokens ? +inner : inner );
				canonicalValue = appendCanonical( canonicalValue, inner );
			} else {
				const quoted = `${ quote }${ inner }${ quote }`;
				tokens.push( quoted );
				canonicalValue = appendCanonical( canonicalValue, formatQuotedLabel( quoted, quote ) );
			}
			i = closeIdx + 1;
			continue;
		}

		// 2. Bracket segment: [33], [-1], ["99"], [SymbolFor(x)], or non-integer [user-id] / ["p.q"]
		if ( ch === '[' ) {
			let j = i + 1;
			while ( j < len && raw.charCodeAt( j ) <= 32 ) { j++; }

			let depth = 1;
			let scan = j;
			let activeQuote = '';
			while ( scan < len && depth > 0 ) {
				const c = raw[ scan ];
				if ( activeQuote.length > 0 ) {
					if ( c === activeQuote ) { activeQuote = ''; }
				} else if ( c === '"' || c === "'" ) {
					activeQuote = c;
				} else if ( c === '[' ) {
					depth++;
				} else if ( c === ']' ) {
					depth--;
					if ( depth === 0 ) { break; }
				}
				scan++;
			}

			if ( depth !== 0 ) {
				emitSyntaxError(
					activeQuote.length > 0
						? `Unclosed ${ activeQuote } quote inside brackets`
						: "Unclosed '[' bracket",
					raw
				);
			}

			const inner = raw.slice( j, scan ).trim();

			if (
				inner.length >= 3 &&
				( inner[ 0 ] === '"' || inner[ 0 ] === "'" ) &&
				inner[ inner.length - 1 ] === inner[ 0 ]
			) {
				const unquoted = inner.slice( 1, -1 );
				if ( isIntegerKey( unquoted ) ) {
					tokens.push( numericTokens ? +unquoted : unquoted );
					canonicalValue = appendCanonical( canonicalValue, unquoted );
					i = scan + 1;
					continue;
				}
			}

			const symParsed = tryParseSymbolExpr( inner );
			if ( symParsed !== null ) {
				tokens.push( symParsed.sym );
				canonicalValue = appendCanonical( canonicalValue, symParsed.label );
			} else if ( isIntegerKey( inner ) ) {
				tokens.push( numericTokens ? +inner : inner );
				canonicalValue = appendCanonical( canonicalValue, inner );
			} else {
				const bracketed = `[${ inner }]`;
				tokens.push( bracketed );
				canonicalValue = appendCanonical( canonicalValue, bracketed );
			}
			i = scan + 1;
			continue;
		}

		// 3. Unquoted dot segment up to next '.' or '['
		let end = i;
		if (
			raw.charCodeAt( i ) === 83 &&
			( raw.startsWith( 'SymbolFor(', i ) || raw.startsWith( 'Symbol(', i ) )
		) {
			const closeParen = raw.indexOf( ')', i + 7 );
			if ( closeParen === -1 ) {
				emitSyntaxError( 'Unclosed symbol expression', raw );
			}
			end = closeParen + 1;
		}
		while ( end < len ) {
			const c = raw.charCodeAt( end );
			if ( c === 46 || c === 91 ) { break; }
			end++;
		}
		const segment = raw.slice( i, end ).trim();
		canonicalValue = emitSegment( segment, numericTokens, tokens, canonicalValue, false );
		i = end;
	}

	return { tokens, value: canonicalValue };
}

const PLAIN_DISALLOWED = 0b01;
const QUOTE_REQUIRED = 0b10;

const CHAR_FLAGS = new Uint8Array( 94 );
CHAR_FLAGS[ 34 ] = PLAIN_DISALLOWED | QUOTE_REQUIRED; // '"'
CHAR_FLAGS[ 39 ] = PLAIN_DISALLOWED | QUOTE_REQUIRED; // "'"
CHAR_FLAGS[ 40 ] = PLAIN_DISALLOWED;                  // '('
CHAR_FLAGS[ 46 ] = QUOTE_REQUIRED;                    // '.'
CHAR_FLAGS[ 91 ] = PLAIN_DISALLOWED | QUOTE_REQUIRED; // '['
CHAR_FLAGS[ 93 ] = PLAIN_DISALLOWED | QUOTE_REQUIRED; // ']'
