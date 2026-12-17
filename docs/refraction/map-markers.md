# Map markers and Hotspot containers (0.182.0)

## Google Maps: Markers

`includes/widgets/google-maps.php` (settings, markup), `modules/map-markers` (address lookup, script).

**Content > Markers**: a list; each marker has Name, Address, Map Point (latitude, longitude), Marker Text (empty: its
number), More Text, Link / Link Text, Tooltip Side. Below the list: Map Shows (all the markers / the Location at the
Zoom), Closest Zoom (how close "all the markers" may come), Tooltip Trigger, Address In The Tooltip, Pulse Animation.
**Style > Markers**: size, text colour, background; tooltip width, colour, name and text typography, background, padding.

With no markers the widget is the old embed (`q=` the Location). With markers:

- **Markup**: `.rf-gmap` > `iframe` + `.rf-gmap__layer` (also `.refraction-hotspot`, so the Hotspot stylesheet and
  script draw and open the markers) > `.refraction-hotspot__point` with `data-lat` / `data-lng`. A marker with no
  point has `is-unplaced` (hidden on the site).
- **The map**: Google's key-less embed `maps.google.com/maps?ll=LAT,LNG&z=Z&t=m&output=embed` (with an API key,
  `embed/v1/view?center=&zoom=`): centred exactly, no Google pin. PHP writes a first view for a 1000 px box;
  `assets/js/frontend/map-markers.js` (extends the Hotspot handler) works the view out for the box's real size (fit:
  the largest zoom that holds every point with 60 px room each side, at most Closest Zoom) and changes the iframe only
  when it differs. Each marker is placed with Web Mercator (256 px world at zoom 0, ×2 per step) from the view's centre.
  Again on resize (ResizeObserver), so phones get their own zoom.
- **The map stays still**: the layer's `::before` covers the map (so it cannot be dragged away from the markers),
  except the top-left corner where Google's "Open in Maps" button is.
- **Address lookup** (Edit Mode only): 1.2 s after typing stops, every marker whose Address differs from its hidden
  `geo_for` (and the Location, `address_geo` / `address_geo_for`) is asked of `GET refraction/v1/map-geocode?q=&context=&near=`
  (edit_posts). `Classes\Geocoder` asks Nominatim (`address, Location` first when the address does not name the
  Location, then the address alone; at most once a second), then Photon (near the map). Answers kept 30 days in
  transients (not found: a day). The point is saved in Map Point with `geo_for` = the address, so it is not asked again;
  not found saves an empty point and the map names those markers ("Not found on the map: ...") and shows them at the
  bottom middle to be dragged into place.
- **Drag** (Edit Mode): a marker dropped on the map saves the point under it (the inverse Mercator sum) and `geo_for`.
- Outbound calls: only the editor's lookups, from the site's server (see CLAUDE.md and readme "External services").

## Hotspot: containers and drag

`modules/pro-widgets/widgets/hotspot.php` is a nested widget (`Widget_Nested_Base`). Each item has a container (a white
card to start, no widgets), placed in `.refraction-hotspot__slot` inside its tooltip. An item's **Container Instead Of
Text** (`tip_container`) shows it (`.refraction-hotspot__tip--box`: no tooltip background or padding of its own; the
Tooltip style's colour, typography, background and padding are for text tooltips, Width for both); otherwise the slot
is hidden and only the text and link show. The site prints a container only for such items.

Hotspots saved before 0.182.0 have no containers: the constructor adds an empty one per item.

Editor: `assets/js/editor/hotspot` registers the element type (slots by order). `handlers/hotspot.js` in Edit Mode:
press a marker and move it to drag it; on release Horizontal / Vertical Position (%) is saved for the screen size shown
(`x` / `x_tablet` / `x_mobile`); a click without moving opens the tooltip whatever the trigger (hover too), and open
tooltips stay open when the widget is drawn again, so a container can be worked on.

Tooltips above and below a marker are centred on it whatever their width (they were placed for 220 px).

Check: `scripts/check-hotspot-map.mjs`.
