<?php
/**
 * Tabbed Menu (0.210.0): the tree made from the rows of the panel and from a WordPress menu, and which link is the
 * page somebody is on. Pure logic: php scripts/test-tabbed-menu.php
 */
define( 'ABSPATH', __DIR__ );
require __DIR__ . '/../modules/tabbed-menu/classes/menu-tree.php';

use Refraction\Modules\TabbedMenu\Classes\Menu_Tree;

$bad = 0;
$is = static function ( string $name, $got, $want ) use ( &$bad ) {
	$ok = $got === $want;
	$bad += $ok ? 0 : 1;
	echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $name . ( $ok ? '' : ' -- got ' . json_encode( $got ) . ', want ' . json_encode( $want ) ) . "\n";
};
$row = static fn( string $kind, string $label, string $url = '', array $more = [] ) => [ 'kind' => $kind, 'label' => $label, 'link' => [ 'url' => $url ] ] + $more;
$names = static fn( array $links ) => array_map( static fn( $l ) => $l['label'] . ( $l['links'] ? '(' . implode( ',', array_column( $l['links'], 'label' ) ) . ')' : '' ), $links );

$rows = [
	$row( 'tab', 'Visitor' ),
	$row( 'link', 'Events', 'https://a.test/events/' ),
	$row( 'link', 'City', '/city/' ),
	$row( 'sub', 'About the city', '/city/about/' ),
	$row( 'sub', 'Parking', '/city/parking/' ),
	$row( 'tab', 'Business' ),
	$row( 'link', 'About us', 'https://a.test/about-us' ),
	$row( 'sub', 'Staff', 'https://a.test/about-us/staff/' ),
	$row( 'link', 'Elsewhere', 'https://b.test/events/' ),
];
$tabs = Menu_Tree::from_rows( $rows );
$is( 'two tabs in order', array_column( $tabs, 'label' ), [ 'Visitor', 'Business' ] );
$is( 'links under their tab, sub links under their link', $names( $tabs[0]['links'] ), [ 'Events', 'City(About the city,Parking)' ] );
$is( 'each knows its row, for Edit Mode', [ $tabs[1]['row'], $tabs[1]['links'][0]['links'][0]['row'] ], [ 6, 8 ] );
$is( 'no rows: no tabs', Menu_Tree::from_rows( [] ), [] );
$is( 'links before the first tab get one without a name', array_map( static fn( $t ) => [ $t['label'], count( $t['links'] ) ], Menu_Tree::from_rows( [ $row( 'link', 'Home', '/' ), $row( 'tab', 'More' ) ] ) ), [ [ '', 1 ], [ 'More', 0 ] ] );
$is( 'a sub link with no link above it becomes a link', $names( Menu_Tree::from_rows( [ $row( 'tab', 'T' ), $row( 'sub', 'Alone', '/x' ) ] )[0]['links'] ), [ 'Alone' ] );
$is( 'a link with neither words nor icon is left out', $names( Menu_Tree::from_rows( [ $row( 'tab', 'T' ), $row( 'link', ' ' ), $row( 'link', 'B' ) ] )[0]['links'] ), [ 'B' ] );

$post = static fn( int $id, int $parent, string $title, string $url, bool $gone = false ) => (object) [ 'ID' => $id, 'menu_item_parent' => (string) $parent, 'title' => $title, 'url' => $url, 'target' => 7 === $id ? '_blank' : '', 'xfn' => '', '_invalid' => $gone ];
$menu = [ $post( 5, 0, 'One', '/one/' ), $post( 6, 5, 'Under one', '/one/a/' ), $post( 7, 6, 'Deeper', '/one/a/b/' ), $post( 8, 0, 'Gone', '/gone/', true ), $post( 9, 77, 'Lost parent', '/lost/' ) ];
$tree = Menu_Tree::from_menu( $menu );
$is( 'a menu keeps its levels', [ $names( $tree ), $tree[0]['links'][0]['links'][0]['label'] ], [ [ 'One(Under one)', 'Lost parent' ], 'Deeper' ] );
$is( 'a menu keeps "open in a new tab"', $tree[0]['links'][0]['links'][0]['new'], true );
$with = Menu_Tree::from_rows( [ $row( 'tab', 'Menu', '', [ 'from' => 'menu', 'menu' => 'main' ] ), $row( 'link', 'And one more', '/z/' ) ], static fn( $slug ) => 'main' === $slug ? $menu : [] );
$is( 'a tab filled by a menu, with links of its own after it', $names( $with[0]['links'] ), [ 'One(Under one)', 'Lost parent', 'And one more' ] );

$at = static function ( string $url ) use ( $tabs ) {
	[ $marked, $open ] = Menu_Tree::mark( $tabs, $url, 'https://a.test/' );
	$found = [];
	$walk = static function ( array $links ) use ( &$walk, &$found ) {
		foreach ( $links as $link ) {
			if ( $link['state'] ) {
				$found[] = $link['label'] . ':' . $link['state'];
			}
			$walk( $link['links'] );
		}
	};
	array_map( $walk, array_column( $marked, 'links' ) );
	return [ $open, $found ];
};
$is( 'on a page of the menu', $at( 'https://a.test/events/' ), [ 0, [ 'Events:current' ] ] );
$is( 'on a sub page: the link above it is marked too, and its tab opens', $at( 'https://a.test/about-us/staff' ), [ 1, [ 'About us:above', 'Staff:current' ] ] );
$is( 'on a page below one of the menu: the nearest link', $at( 'https://a.test/city/parking/north/' ), [ 0, [ 'City:above', 'Parking:above' ] ] );
$is( 'on a page that is not in it: the first tab, nothing marked', $at( 'https://a.test/news/' ), [ 0, [] ] );
$is( 'a page whose name only starts the same is another page', $at( 'https://a.test/events-2025/' ), [ 0, [] ] );
$is( 'the home page does not mark every page', Menu_Tree::mark( Menu_Tree::from_rows( [ $row( 'link', 'Home', '/' ) ] ), 'https://a.test/news/', 'https://a.test/' )[0][0]['links'][0]['state'], '' );
$plain = Menu_Tree::from_rows( [ $row( 'link', 'A', 'https://a.test/?page_id=4' ), $row( 'link', 'B', 'https://a.test/?page_id=5' ), $row( 'link', 'C', '#part' ), $row( 'link', 'D', 'mailto:x@a.test' ) ] );
$is( 'plain addresses (?page_id=)', array_column( Menu_Tree::mark( $plain, 'https://a.test/?page_id=5&utm=1', 'https://a.test/' )[0][0]['links'], 'state' ), [ '', 'current', '', '' ] );
$is( 'a site in a folder', Menu_Tree::mark( Menu_Tree::from_rows( [ $row( 'link', 'Home', 'https://a.test/shop/' ), $row( 'link', 'Hats', '/shop/hats/' ) ] ), 'https://a.test/shop/hats/red/', 'https://a.test/shop/' )[0][0]['links'][1]['state'], 'above' );
// Mega Menu asks the same question for one link (0.217.0): with plain links every page has the same path.
$h = 'https://a.test/';
$is( 'one link: another page by number is not this page', Menu_Tree::is_page( 'https://a.test/?page_id=7', 'https://a.test/?page_id=5', $h ), false );
$is( 'one link: this page by number, with a preview key and a place on it', Menu_Tree::is_page( 'https://a.test/?page_id=5#prices', 'https://a.test/?page_id=5&preview=1', $h ), true );
$is( 'one link: home is not a page by number', Menu_Tree::is_page( 'https://a.test/', 'https://a.test/?page_id=5', $h ), false );
$is( 'one link: same address, with or without the last slash', Menu_Tree::is_page( '/about', 'https://a.test/about/?x=1', $h ), true );
$is( 'one link: a page above is not this page', Menu_Tree::is_page( '/news/', 'https://a.test/news/2025/', $h ), false );
$is( 'one link: nothing and a place on the page', [ Menu_Tree::is_page( '', $h, $h ), Menu_Tree::is_page( '#top', $h, $h ) ], [ false, false ] );

echo $bad ? "$bad failed\n" : "all passed\n";
exit( $bad ? 1 : 0 );
