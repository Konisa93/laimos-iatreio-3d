# AI prompts — Ιατρείο Β΄ ορόφου, Παναγή Κυριακού 12

Draft v3 for review. Nothing has been generated; no Higgsfield credits used.

**What we're making:** a photoreal photo tour of the whole floor that you move through on the phone (drag to look across each wide photo, tap to go to the next spot). The 3D walkthrough stays for free walking.

**How these are used:** each prompt goes with one reference frame rendered from our 3D model at that exact viewpoint. The walls, openings and layout (διαρρύθμιση) come from the architect's plan through that frame and must not change; the prompt only changes materials, furniture style and light.
**One prompt = Layout lock + Shared style + Lighting + Quality + the view's text** (paste them together, layout lock first).

**Budget (100 credits):** 13 photos × 2 credits = 26 · redos ≈ 14 · spare ≈ 60.

---

## 0. Layout lock (first line of every prompt)

> STRICT: this is an architectural plan visualisation. Reproduce the reference image's geometry exactly — every wall, corner, partition, column, ceiling height, window, glass door and door opening stays in the same position, size and proportion. Same camera position, angle and lens. Do not move, add, remove, widen or narrow any wall or opening, do not open up or close off any space, do not change the floor plan. Only change surface materials, furniture styling, decoration and lighting.

## 1. Shared style

> A real photograph, not a 3D render: a luxury private medical practice in Athens, Greece, photographed for an architecture and design magazine. Quiet-luxury modern interior in a restrained palette of natural light oak, warm beige and soft white. Wide-plank light oak floor with visible natural grain, smooth warm-white plaster walls, full-height flush oak doors with concealed hinges and slim brushed-brass pulls, floor-to-ceiling sheer white linen curtains on slim ceiling tracks, gently draped. Contemporary designer furniture with soft rounded forms, upholstered in beige and ivory bouclé and linen; honed travertine and warm stone surfaces; small brushed-brass details; a few sculptural plants and ceramics. Expensive, calm and welcoming.

## 2. Lighting

> Layered, warm and soft: natural Mediterranean daylight filtering through the sheer curtains, soft realistic shadows and bounce light; warm 2700 K hidden LED coves in the ceiling edges; a few small recessed downlights; designer lamps glowing softly — a sculptural paper or opal-glass pendant, a slim brass floor lamp, minimal plaster wall sconces. Balanced exposure, no blown-out windows, no yellow cast.

## 3. Quality

> Furniture stays in the same places as in the reference image, restyled. Shot on a full-frame camera with a 24 mm tilt-shift lens at eye level, vertical lines perfectly straight, ultra-high resolution, crisp fine detail, natural film-like tones, real material textures (wood grain, fabric weave, stone pores). No people, no text, no logos, no watermarks, no clutter.

**Negative (for models that take one):** changed layout, moved or extra walls, extra windows or doors, different room shape, 3D render, CGI, video-game look, plastic or flat textures, oversaturated colours, harsh shadows, fisheye distortion, cheap furniture, cluttered, blurry, low resolution, warped lines.

---

## 4. Viewpoints (13 photos)

Reference frames are in `ai-frames/view-NN.png` (2100×900, rendered from the 3D at eye height 1.55 m); `ai-frames/contact-sheet.jpg` shows them all.

| # | Space | Where the camera stands → looks | Prompt |
|---|---|---|---|
| 01 | Είσοδος | just inside the entrance → whole waiting / reception space | 4.1 + 4.2 |
| 02 | Υποδοχή | waiting area → reception desk | 4.2 |
| 03 | Αναμονή | centre → sofa in the bay | 4.1 |
| 04 | Αναμονή | bay → TV wall, reception and office door | 4.1 |
| 05 | Αναμονή | reception side → TV wall and balcony door | 4.1 |
| 06 | Γραφείο | office door → glass door to balcony 4 | 4.3 |
| 07 | Γραφείο | by the balcony door → desk and wardrobes | 4.3 |
| 08 | Λουτρό | bathroom door → shower and vanity (optional, tight room) | 4.5 |
| 11 | Εξεταστήριο | door → couch | 4.4 |
| 12 | Εξεταστήριο | corner by the cabinet → balcony door | 4.4 |
| 13 | Εξώστης 3 | east end → along the balcony | 4.6 |
| 15 | Εξώστης 4 | on balcony 4 → into the office through the glass door | 4.6 + 4.3 |
| 16 | Κλιμακοστάσιο | lift lobby → spiral oak stair | lobby text below |

Dropped: guest WC and a second bathroom / balcony view — too tight to frame well.

**Cost (Higgsfield estimate, nano_banana_pro, 21:9):** 2 credits per photo at 2K, 4 at 4K.
- 13 photos at 2K = **26 credits**; a second version of every photo = another 26.
- Safest start: **one test photo (view 03) = 2 credits**, check that the layout stayed true, then the rest.

**Lobby (view 16):** Lift lobby and stair hall: sculptural spiral staircase with floating light-oak treads and soft LED step lights winding around a white central column, warm-white plaster walls, brushed-steel lift doors, a single plaster wall sconce.


## 4b. Room texts

### 4.1 Αναμονή (waiting lounge)
Reference frame: standing in the waiting area, looking toward the bay window.

> Waiting lounge: a low, deep L-shaped sofa in ivory bouclé fills the bay under the wide window, with linen cushions in sand and oatmeal tones; sheer white curtains behind it. In front, a sculptural rounded travertine coffee table with a ceramic vase and a few art books, two soft beige poufs, and a curved oak-and-bouclé lounge chair. A slim fluted-oak console along the partition with a large ultra-thin modern TV mounted flush on the wall above it, its black screen showing a calm warm-toned nature image. A sculptural paper pendant hangs over the coffee table; a slim brass floor lamp glows beside the sofa. A large olive tree in a stone planter.

### 4.2 Υποδοχή (reception)
Reference frame: from the waiting area, looking at the reception desk.

> Reception: a monolithic reception counter in light oak with a fluted vertical-slat front and a soft warm LED glow under its travertine top, a slim minimal monitor, an elegant beige leather chair behind it. Behind the desk, full-height flush oak wall panelling with a backlit open niche holding a few ceramics. Two minimal plaster wall sconces. To the right, the tall flush oak entrance door with a brass pull.

### 4.3 Γραφείο (doctor's office)
Reference frame: from the office door, looking toward the glass door to balcony 4.

> Doctor's office: a refined oak desk with a travertine inlay, a slim monitor and a small brass table lamp, a beige leather executive chair; two rounded ivory bouclé lounge chairs for patients facing the desk. A full wall of flush oak wardrobes with fine vertical grooves and no visible handles. A floor-to-ceiling slim-framed glass sliding door to a small balcony with a potted olive tree, sheer linen curtains drawn to one side, morning sunlight falling softly across the oak floor. An opal-glass pendant above the desk.

### 4.4 Εξεταστήριο (examination room)
Reference frame: from the door, looking at the examination couch and the balcony door.

> Examination room, luxury clinic: a sleek examination couch upholstered in soft ivory leather on a light oak plinth, a round ivory stool on a brushed-brass base, a low oak cabinet with a travertine top holding a ceramic vase. Sheer white curtains on the glass balcony door, a tall sculptural plant in a beige stone pot. Soft indirect cove lighting and a minimal wall sconce. Spotless, calm and reassuring.

### 4.5 Λουτρό (bathroom)
Reference frame: from the bathroom door, looking toward the vanity and shower.

> Spa-like bathroom: a floating light-oak vanity with a travertine top and a sculpted stone basin, a brushed-brass wall tap, a large frameless round-cornered mirror with a soft backlight glow. Wall-hung white toilet. Walk-in shower behind a single frameless glass panel, brushed-brass rain shower head. Large-format warm beige travertine-look tiles on floor and walls, a small niche with folded linen towels and a candle.

### 4.6 Εξώστης 3 (balcony)
Reference frame: on the balcony, looking along it toward the street.

> Wraparound balcony: large-format honed limestone pavers, frameless glass railing, a low teak daybed with ivory outdoor cushions, olive trees and soft grasses in large beige stone planters, a slim outdoor floor lantern. Through the glass, a quiet tree-lined Athens street with white low-rise buildings. Golden, clear Mediterranean morning light.

---

## 5. Optional later: video clips (4 s, 720p, start frame = an approved photo)

### 5.1 Αναμονή
> Real camera footage, not CGI: a very slow, smooth dolly forward toward the sofa in the bay, steady gimbal, no shake. Sheer curtains move very slightly in a light breeze; the warm lamps and daylight stay constant. Every object stays exactly in place; nothing appears, disappears or changes shape.

### 5.2 Γραφείο
> Real camera footage, not CGI: a very slow, smooth pan from the oak desk toward the glass balcony door, steady gimbal. Sunlight lies softly on the floor; the sheer curtains move very slightly. Every object stays exactly in place; nothing appears, disappears or changes shape.

---

## 6. Still open

- Clips are optional now; decide after the photos.
- Furniture is restyled, not moved; the AI may still shift small items, so we approve each still before making clips.
