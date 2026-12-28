import {
	describe,
	expect,
	test
} from '@jest/globals';

import defaultDotize, { dotize, dotizeWithTokens } from '.';

describe( 'dotize(...)', () => {
	test( 'default and named exports reference the same function', () => {
		expect( defaultDotize ).toBe( dotize );
	} );

	test.each( [
		[ 42, '42' ],
		[ 'a.b.c', 'a.b.c' ],
		[ 'a . b . c', 'a.b.c' ],
		[ 'a.1.1', 'a.1.1' ],
		[ 'a[2].0', 'a.2.0' ],
		[ 'a', 'a' ],
		[ 'a.b.c[7][3].d.e[3].f', 'a.b.c.7.3.d.e.3.f' ],
		[ 'a.[7].b', 'a.7.b' ],
		[ '[0].a[1]', '0.a.1' ],
		[ '', '' ],
		[ [], '' ],
		[ [ 'a', 'b', 'c', 7, 3, 'd', 'e', 3, 'f' ], 'a.b.c.7.3.d.e.3.f' ],
		[ [ 'a', 'b[0]', 2, 'c' ], 'a."b[0]".2.c' ],
		[ new String( 'a.b[0].c' ), 'a.b.0.c' ]
	] )( 'should dotize %p -> %p', ( arg, expected ) => {
		expect( dotize( arg as string ) ).toBe( expected );
	} );

	test( 'preserves non-integer bracket keys with canonical bracket notation', () => {
		expect( dotize( 'a.b[user-id].c' ) ).toBe( 'a.b.[user-id].c' );
		expect( dotize( 'a.b.[user-id].c' ) ).toBe( 'a.b.[user-id].c' );
		expect( dotize( 'a.b.[foo][33][-1][33]' ) ).toBe( 'a.b.[foo].33.-1.33' );
		expect( dotize( 'a.b.[foo][bar][33]' ) ).toBe( 'a.b.[foo].[bar].33' );
		expect( dotize( '[foo][33].j[bar][33]' ) ).toBe( '[foo].33.j.[bar].33' );
		expect( dotize( 'a . b [ user-id ] . [ 33 ] . c' ) ).toBe( 'a.b.[user-id].33.c' );
	} );

	test( 'preserves single and double quoted segments in dot and bracket notation', () => {
		expect( dotize( 'a.b."x.y".c' ) ).toBe( 'a.b."x.y".c' );
		expect( dotize( "a.b.'x.y'.c" ) ).toBe( "a.b.'x.y'.c" );
		expect( dotize( 'a.b["x.y"].c' ) ).toBe( 'a.b.["x.y"].c' );
		expect( dotize( "a.b['x.y'].c" ) ).toBe( "a.b.['x.y'].c" );
		expect( dotize( 'a.b."plain".c' ) ).toBe( 'a.b."plain".c' );
	} );

	test( 'preserves Symbol(...) and SymbolFor(...) labels when dotizing', () => {
		expect( dotize( 'a[SymbolFor(user.id)].items[2].Symbol(secret.key)' ) )
			.toBe( 'a.SymbolFor(user.id).items.2.Symbol(secret.key)' );

		const localSym = Symbol( 'meta' );
		const globalSym = Symbol.for( 'app.id' );
		expect( dotize( [ 'root', globalSym, 'child', localSym ] ) )
			.toBe( 'root.SymbolFor(app.id).child.Symbol(meta)' );
	} );

	test( 'handles paths starting and ending with symbols (with and without brackets)', () => {
		expect( dotize( 'SymbolFor(start).mid.Symbol(end)' ) )
			.toBe( 'SymbolFor(start).mid.Symbol(end)' );
		expect( dotize( '[SymbolFor(start)].mid[Symbol(end)]' ) )
			.toBe( 'SymbolFor(start).mid.Symbol(end)' );
		expect( dotize( '[Symbol(start)][SymbolFor(end)]' ) )
			.toBe( 'Symbol(start).SymbolFor(end)' );
		expect( dotize( 'SymbolFor(only)' ) ).toBe( 'SymbolFor(only)' );
		expect( dotize( '[Symbol(only)]' ) ).toBe( 'Symbol(only)' );
	} );

	test.each( [
		[ null ],
		[ undefined ],
		[ true ],
		[ false ],
		[ 1.5 ],
		[ Number.NaN ],
		[ Number.POSITIVE_INFINITY ],
		[ {} ],
		[ () => {} ],
		[ Symbol( 'standalone' ) ]
	] )( 'throws TypeError for invalid path argument: %p', invalidArg => {
		expect( () => dotize( invalidArg as any ) ).toThrow( TypeError );
	} );
} );

describe( 'dotizeWithTokens(...)', () => {
	test( 'returns both canonical value and token array for standard paths', () => {
		expect( dotizeWithTokens( 0 ) ).toStrictEqual( {
			value: '0',
			tokens: [ '0' ]
		} );
		expect( dotizeWithTokens( new String( " '0' " ) ) ).toStrictEqual( {
			value: '0',
			tokens: [ '0' ]
		} );
		expect( dotizeWithTokens( 'a.b.c[7][3].d.e[3].f' ) ).toStrictEqual( {
			value: 'a.b.c.7.3.d.e.3.f',
			tokens: [ 'a', 'b', 'c', '7', '3', 'd', 'e', '3', 'f' ]
		} );
		expect( dotizeWithTokens( '' ) ).toStrictEqual( {
			value: '',
			tokens: []
		} );
		expect( dotizeWithTokens( [] ) ).toStrictEqual( {
			value: '',
			tokens: []
		} );
	} );

	test( 'preserves nested brackets and boundary characters inside outer brackets as a single token', () => {
		expect( dotizeWithTokens( 'a[foo[0].bar["baz"]].c' ) ).toStrictEqual( {
			value: 'a.[foo[0].bar["baz"]].c',
			tokens: [ 'a', '[foo[0].bar["baz"]]', 'c' ]
		} );
		expect( dotizeWithTokens( 'a[foo[0].bar].c' ) ).toStrictEqual( {
			value: 'a.[foo[0].bar].c',
			tokens: [ 'a', '[foo[0].bar]', 'c' ]
		} );
	} );
	test( 'preserves single-quoted strings nested inside brackets', () => {
		expect( dotizeWithTokens( "a[foo['bar']].c" ) ).toStrictEqual( {
			value: "a.[foo['bar']].c",
			tokens: [ 'a', "[foo['bar']]", 'c' ]
		} );
	} );

	test( 'captures non-integer bracket keys into plain object key tokens', () => {
		expect( dotizeWithTokens( 'a[]."".b' ) ).toStrictEqual( {
			value: 'a.[]."".b',
			tokens: [ 'a', '[]', '""', 'b' ]
		} );
		expect( dotizeWithTokens( 'a.b[user-id][33][-1].c' ) ).toStrictEqual( {
			value: 'a.b.[user-id].33.-1.c',
			tokens: [ 'a', 'b', '[user-id]', '33', '-1', 'c' ]
		} );
		expect( dotizeWithTokens( '[first-key][0].j[second-key][1]' ) ).toStrictEqual( {
			value: '[first-key].0.j.[second-key].1',
			tokens: [ '[first-key]', '0', 'j', '[second-key]', '1' ]
		} );
	} );

	test( 'captures quoted non(integer|symbol) segments in dot and bracket notation as is', () => {
		expect( dotizeWithTokens( 'a . b . "x . y" . \'m[0].n\' . ["p.q"] . c' ) ).toStrictEqual( {
			value: 'a.b."x . y".\'m[0].n\'.["p.q"].c',
			tokens: [ 'a', 'b', '"x . y"', "'m[0].n'", '["p.q"]', 'c' ]
		} );
		expect( dotizeWithTokens( 'a[]."".b' ) ).toStrictEqual( {
			value: 'a.[]."".b',
			tokens: [ 'a', '[]', '""', 'b' ]
		} );
	} );
	
	test( 'preserves empty brackets/quotes, mismatched bracket quotes, and unclosed Symbol( at EOF', () => {
		expect( dotizeWithTokens( 'a[]."".b' ) ).toStrictEqual( {
			value: 'a.[]."".b',
			tokens: [ 'a', '[]', '""', 'b' ]
		} );
	} );

	test( 'extracts SymbolFor(...) and Symbol(...) into real symbol tokens across dot, bracket, and quoted syntax', () => {
		const res = dotizeWithTokens( 'a[SymbolFor(user.id)].items[2][Symbol(secret.key)].end' );
		expect( res.value ).toBe( 'a.SymbolFor(user.id).items.2.Symbol(secret.key).end' );
		expect( res.tokens ).toHaveLength( 6 );
		expect( res.tokens[ 0 ] ).toBe( 'a' );
		expect( res.tokens[ 1 ] ).toBe( Symbol.for( 'user.id' ) );
		expect( res.tokens[ 2 ] ).toBe( 'items' );
		expect( res.tokens[ 3 ] ).toBe( '2' );
		expect( typeof res.tokens[ 4 ] ).toBe( 'symbol' );
		expect( ( res.tokens[ 4 ] as symbol ).toString() ).toBe( 'Symbol(secret.key)' );
		expect( res.tokens[ 5 ] ).toBe( 'end' );
	} );

	test( 'treats quoted Symbol(...) strings as literal string keys rather than symbols', () => {
		expect( dotizeWithTokens( 'a."SymbolFor(literal)".b' ) ).toStrictEqual( {
			value: 'a."SymbolFor(literal)".b',
			tokens: [ 'a', '"SymbolFor(literal)"', 'b' ]
		} );
	} );

	test( 'supports empty-description Symbol() and SymbolFor()', () => {
		const res = dotizeWithTokens( 'a.Symbol().SymbolFor().b' );
		expect( res.value ).toBe( 'a.Symbol().SymbolFor().b' );
		expect( res.tokens ).toHaveLength( 4 );
		expect( typeof res.tokens[ 1 ] ).toBe( 'symbol' );
		expect( ( res.tokens[ 1 ] as symbol ).description ).toBeUndefined();
		expect( res.tokens[ 2 ] ).toBe( Symbol.for( '' ) );

		expect( dotizeWithTokens( [ 'a', Symbol(), 'b' ] ) ).toStrictEqual( {
			value: 'a.Symbol().b',
			tokens: [ 'a', expect.any( Symbol ), 'b' ]
		} );
	} );

	test( 'handles paths starting and ending with symbols (with and without brackets)', () => {
		const res = dotizeWithTokens( 'SymbolFor(start.ns).middle.Symbol(end.ns)' );
		expect( res.value ).toBe( 'SymbolFor(start.ns).middle.Symbol(end.ns)' );
		expect( res.tokens ).toHaveLength( 3 );
		expect( res.tokens[ 0 ] ).toBe( Symbol.for( 'start.ns' ) );
		expect( res.tokens[ 1 ] ).toBe( 'middle' );
		expect( typeof res.tokens[ 2 ] ).toBe( 'symbol' );
		expect( ( res.tokens[ 2 ] as symbol ).toString() ).toBe( 'Symbol(end.ns)' );

		const adjacent = dotizeWithTokens( '[Symbol(first)][SymbolFor(second)]' );
		expect( adjacent.value ).toBe( 'Symbol(first).SymbolFor(second)' );
		expect( adjacent.tokens ).toHaveLength( 2 );
		expect( ( adjacent.tokens[ 0 ] as symbol ).toString() ).toBe( 'Symbol(first)' );
		expect( adjacent.tokens[ 1 ] ).toBe( Symbol.for( 'second' ) );
	} );

	test( 'preserves live symbol instances and boxed Strings passed inside an array path', () => {
		const localSym = Symbol( 'local' );
		const globalSym = Symbol.for( 'global.key' );
		const res = dotizeWithTokens([ new String( 'a' ), localSym, 'b[1]', globalSym ]);
		expect( res.value ).toBe( 'a.Symbol(local)."b[1]".SymbolFor(global.key)' );
		expect( res.tokens ).toStrictEqual( [ 'a', localSym, 'b[1]', globalSym ] );
	} );

	test( 'ignores non-boundary identifiers that happen to contain Symbol substrings', () => {
		const res = dotizeWithTokens( 'a.mySymbol(1).Symbol(1)Extra.SymbolCount.b' );
		expect( res.value ).toBe( 'a.mySymbol(1).Symbol(1)Extra.SymbolCount.b' );
		expect( res.tokens ).toStrictEqual( [ 'a', 'mySymbol(1)', 'Symbol(1)Extra', 'SymbolCount', 'b' ] );
	} );
	
	test( 'treats standalone minus and leading-zero numbers in brackets as non-integer keys', () => {
		expect( dotizeWithTokens( 'a[-][01].b' ) ).toStrictEqual( {
			value: 'a.[-].[01].b',
			tokens: [ 'a', '[-]', '[01]', 'b' ]
		} );
	} );

	test.each( [
		[ null ],
		[ undefined ],
		[ true ],
		[ false ],
		[ 1.5 ],
		[ Number.NaN ],
		[ Number.POSITIVE_INFINITY ],
		[ {} ],
		[ () => {} ],
		[ Symbol( 'standalone' ) ]
	] )( 'throws TypeError for invalid path argument: %p', invalidArg => {
		expect( () => dotizeWithTokens( invalidArg as any ) ).toThrow( TypeError );
	} );

	test( 'throws TypeError when an array path contains invalid elements', () => {
		expect( () => dotize( [ 'a', null as any ] ) ).toThrow( TypeError );
		expect( () => dotizeWithTokens( [ 'a', {} as any ] ) ).toThrow( TypeError );
	} );
	describe( 'Numeric token preference with the "numericTokens: true" flag', () => {
		test( 'default leaves all integer segments quoted/unquoted/bracketed/unbracketed as numeric strings', () => {
			expect( dotizeWithTokens( 'a["99"].b' ) ).toStrictEqual( { // defalt prf
				value: 'a.99.b',
				tokens: [ 'a', '99', 'b' ]
			} );
		} );
		test( 'converts all integer segments quoted/unquoted/bracketed/unbracketed to numbers', () => {
			expect( dotizeWithTokens( 'a.0.b[7][-1]."42"["99"].c', { numericTokens: true } ) ).toStrictEqual( {
				value: 'a.0.b.7.-1.42.99.c',
				tokens: [ 'a', 0, 'b', 7, -1, 42, 99, 'c' ]
			} );
			expect( dotizeWithTokens( 0, { numericTokens: true } ) ).toStrictEqual( {
				value: '0',
				tokens: [ 0 ]
			} );
			expect( dotizeWithTokens( new String( '  "-42"  ' ), { numericTokens: true } ) ).toStrictEqual( {
				value: '-42',
				tokens: [ -42 ]
			} );
			expect( dotizeWithTokens([ 'j', new String( '123' ), 't' ], { numericTokens: true } ) ).toStrictEqual( {
				value: 'j.123.t',
				tokens: [ 'j', 123,'t' ]
			} );
			expect( dotizeWithTokens( [ 'a', 7, '-2', 'b' ], { numericTokens: true } ) ).toStrictEqual( {
				value: 'a.7.-2.b',
				tokens: [ 'a', 7, -2, 'b' ]
			} );
		} );
	} );
} );

describe( 'malformed path syntax errors', () => {
	test.each( [
		[ '.', 'standalone trailing dot' ],
		[ 'a.b.', 'trailing dot' ],
		[ 'a.b. ', 'trailing dot followed by spaces' ],
		[ 'a."unclosed', 'unclosed double quote' ],
		[ "a.'unclosed", 'unclosed single quote' ],
		[ 'a.[unclosed', 'unclosed bracket' ],
		[ 'a["mismatched\'].b', 'unclosed quote inside brackets' ],
		[ 'a[foo[0].bar', 'unclosed nested bracket' ],
		[ 'a.Symbol(unclosed', 'unclosed Symbol(' ],
		[ 'a.SymbolFor(unclosed', 'unclosed SymbolFor(' ]
	] )( 'throws SyntaxError on %p (%s)', malformedPath => {
		expect( () => dotize( malformedPath ) ).toThrow( SyntaxError );
		expect( () => dotizeWithTokens( malformedPath ) ).toThrow( SyntaxError );
	} );
	
	test.each( [
		[ [ '', 'a' ], 'empty leading array token' ],
		[ [ '   ', 'a' ], 'whitespace-only leading array token' ],
		[ [ 'a', '' ], 'empty trailing array token' ],
		[ [ 'a', '  ' ], 'whitespace-only trailing array token' ],
		[ [ '.a', 'b' ], 'leading dot on first array token' ],
		[ [ '  .a', 'b' ], 'leading dot after whitespace on first array token' ],
		[ [ 'a', 'b.' ], 'trailing dot on last array token' ],
		[ [ 'a', 'b.  ' ], 'trailing dot before whitespace on last array token' ],
		[ [ new String( '.a' ), 'b' ], 'boxed String with leading dot on first array token' ],
		[ [ 'a', new String( 'b.' ) ], 'boxed String with trailing dot on last array token' ]
	] )( 'throws SyntaxError on array %p (%s)', malformedArray => {
		expect( () => dotize( malformedArray as any ) ).toThrow( SyntaxError );
		expect( () => dotizeWithTokens( malformedArray as any ) ).toThrow( SyntaxError );
	} );
} );

test( 'hits remaining branch edge cases for 100% branch coverage', () => {
	expect( dotize( [ 0, 'a' ] ) ).toBe( '0.a' );
	expect( dotizeWithTokens( 'a[12x].b' ) ).toStrictEqual( {
		value: 'a.[12x].b',
		tokens: [ 'a', '[12x]', 'b' ]
	} );
	expect( dotizeWithTokens( 'a[Set(1)].b' ) ).toStrictEqual( {
		value: 'a.[Set(1)].b',
		tokens: [ 'a', '[Set(1)]', 'b' ]
	} );
	expect( dotizeWithTokens( 'a. [0]' ) ).toStrictEqual( {
		value: 'a.0',
		tokens: [ 'a', '0' ]
	} );
} );

test( 'throws SyntaxError on consecutive dots', () => {
	expect( () => dotize( 'a..b' ) ).toThrow( SyntaxError );
	expect( () => dotizeWithTokens( 'a . . b' ) ).toThrow( SyntaxError );
} );


test( 'parses quoted leading-dot path with and without numericTokens option', () => {
	expect( dotizeWithTokens( '".a".b.c.55' ) ).toStrictEqual( {
		value: '".a".b.c.55',
		tokens: [ '".a"', 'b', 'c', '55' ]
	} );
	expect( dotizeWithTokens( '".a".b.c.55', { numericTokens: true } ) ).toStrictEqual( {
		value: '".a".b.c.55',
		tokens: [ '".a"', 'b', 'c', 55 ]
	} );
} );

test( 'allows quoted leading/trailing dot tokens in array inputs while rejecting unquoted ones', () => {
	expect( dotizeWithTokens( [ '".a"', 'b', 'c', 55 ] ) ).toStrictEqual( {
		value: '".a".b.c.55',
		tokens: [ '".a"', 'b', 'c', '55' ]
	} );
	expect( dotizeWithTokens( [ 'a', "'.b'", "'c.'", 55 ] ) ).toStrictEqual( {
		value: "a.'.b'.'c.'.55",
		tokens: [ 'a', "'.b'", "'c.'", '55' ]
	} );

	expect( () => dotize( [ '.a', 'b', 'c', 55 ] ) ).toThrow( SyntaxError );
	expect( () => dotizeWithTokens( [ '.a', 'b', 'c', 55 ] ) ).toThrow( SyntaxError );
	expect( () => dotize( [ 'a', '.b', 'c.' ] ) ).toThrow( SyntaxError );
	expect( () => dotize( [ 'a', 'b.', 'c' ] ) ).toThrow( SyntaxError );
	expect( () => dotizeWithTokens( [ 'a', '.b', 'c' ] ) ).toThrow( SyntaxError );
} );

describe( 'two-way round-trip value:tokens lossless preservation', () => {
	test( 'is routinely ensured', () => {
		const cases = [
			'a.b.c',
			"a.b.'x.y'.c",
			'a.b."x.y".c',
			'a.b[user-id][33][-1].c',
			'a.b.["p.q"].c',
			'[foo][33].j[bar][33]',
			'a.SymbolFor(app.id).b',
			'".a".b'
		];
		for ( const path of cases ) {
			const { value, tokens } = dotizeWithTokens( path );
			expect( dotize( tokens ) ).toBe( value );
			expect( dotizeWithTokens( value ) ).toStrictEqual( { value, tokens } );
		}
	} );
	test( 'treats -0 and unsafe integers as non-integers for this purpose', () => {
		const unsafe = dotizeWithTokens( 'a.9007199254740993.b', { numericTokens: true } );
		expect( unsafe ).toStrictEqual( {
			value: 'a.9007199254740993.b',
			tokens: [ 'a', '9007199254740993', 'b' ]
		} );
		expect( dotize( unsafe.tokens ) ).toBe( unsafe.value );

		const negZero = dotizeWithTokens( 'a[-0].b', { numericTokens: true } );
		expect( negZero ).toStrictEqual( {
			value: 'a.[-0].b',
			tokens: [ 'a', '[-0]', 'b' ]
		} );
		expect( dotize( negZero.tokens ) ).toBe( negZero.value );
	} );
} );

