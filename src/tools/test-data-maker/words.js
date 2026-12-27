// The words that made-up rows are built from. Last names, companies, streets and
// cities are invented, so that no row is about a real person.
const list = (text) => text.trim().split(/\s*,\s*/);

export const FIRST = list(`
  Maria, James, Linda, Robert, Susan, Daniel, Karen, Kevin, Laura, Brian,
  Nina, Oscar, Tina, Victor, Wendy, Aaron, Bella, Carlos, Diana, Ethan,
  Fiona, George, Hannah, Isaac, Julia, Kyle, Leah, Marcus, Nora, Owen,
  Paula, Quentin, Rosa, Simon, Tara, Umar, Vera, Walter, Yara, Zach,
  Alice, Bruno, Clara, David, Elena, Felix, Grace, Henry, Irene, Jacob,
  Keisha, Liam, Megan, Nathan, Olivia, Pedro, Rachel, Samuel, Teresa, Vince,
  Amir, Beth, Chloe, Derek, Emma, Frank, Gina, Harold, Ingrid, Jamal,
  Kira, Lucas, Mona, Neil, Opal, Peter, Ruby, Scott, Tomas, Ursula,
  Adam, Brenda, Caleb, Dora, Edgar, Faith, Gavin, Helen, Ivan, Joyce,
  Karl, Lena, Miles, Nadia, Oliver, Priya, Ralph, Sonia, Trevor, Wanda
`);

const join = (starts, ends) =>
  starts.flatMap((start) => ends.map((end) => start + end));

// 100 of them. Two ordinary words must never make the name of somebody known.
export const LAST = join(
  list(
    'Bramble, Dunmer, Fennel, Juniper, Lantern, Nettle, Pebble, Quince, Thistle, Tumble',
  ),
  list('bourne, garth, lowe, mantle, quill, stead, thorn, wick, wold, worthy'),
);

export const CITIES = join(
  list(
    'Bramble, Button, Fern, Gull, Lantern, Mitten, Nettle, Otter, Pebble, Quill, Teapot, Thimble, Tumble, Violin, Walnut',
  ),
  list(
    'hollow, wick, haven, crossing, mere, stead, gate, landing, market, reach',
  ),
);

export const STREETS = join(
  list(
    'Juniper, Lantern, Pebble, Old Mill, Blue Heron, Foxglove, Harbor, Maple, Clover, Quarry, Sparrow, Orchard, Willow, Amber, Cedar, Meadow, Raven, Silver, Tulip, Walnut',
  ),
  list(' Street, Avenue, Road, Lane, Drive').map((word) =>
    word.startsWith(' ') ? word : ` ${word}`,
  ),
);

export const COMPANIES = join(
  join(
    list(
      'Copper, Blue, Little, Quiet, Red, Tall, Golden, Paper, Silver, Happy, Northern, Round, Green, Second, Velvet, Wooden, Early, Bright, Hidden, Swift',
    ),
    list(
      'Lantern, Kettle, Heron, Button, Pebble, Harbor, Thimble, Sparrow, Anchor, Compass, Walnut, Teapot, Ladder, Umbrella, Feather, Cricket, Barrel, Violin, Acorn, Marble, Wagon, Mitten, Beacon, Clover',
    ).map((word) => ` ${word}`),
  ),
  list(
    'Bakery, Books, Bikes, Studio, Foods, Repairs, Travel, Garden, Labs, Tools, Coffee, Music, Prints, Toys, Supply, Movers, Clinic, Films, Paints, Boats, Shoes, Lamps',
  ).map((word) => ` ${word}`),
);

const things = join(
  join(
    ['The '],
    list(
      'blue, small, old, new, second, green, heavy, broken, quiet, spare, last, yellow',
    ),
  ),
  list(
    'kettle, bike, chair, lamp, book, box, ladder, umbrella, table, clock, basket, printer, blanket, bottle, jacket, map, piano, radio, suitcase, teapot',
  ).map((word) => ` ${word}`),
);
export const SENTENCES = join(
  things,
  join(
    list(
      'arrived, was returned, was sold, was found, left the store, came back, was repaired, was moved',
    ).map((word) => ` ${word}`),
    list(
      'two days early, on Monday, before noon, after the storm, without a label, in good shape, a week late, with a note',
    ).map((word) => ` ${word}.`),
  ),
);

export const COUNTRIES = list(`
  United States, Canada, Mexico, Brazil, Chile, Peru, Colombia, Argentina,
  Ireland, France, Spain, Portugal, Italy, Germany, Austria, Poland, Norway,
  Sweden, Finland, Denmark, Greece, Kenya, Ghana, Morocco, Egypt, Nigeria,
  India, Nepal, Japan, Vietnam, Thailand, Indonesia, Australia, New Zealand
`);
