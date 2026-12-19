// Public-domain classics used for previews and empty states.
// Covers are generated typographically, so no artwork is bundled.
export interface SampleBook {
  key: string;
  title: string;
  author: string;
  year: number;
  pages: number;
  subject: string;
  description: string;
  /** 0 to 1, for "continue reading" examples. */
  progress?: number;
}

export const sampleBooks: SampleBook[] = [
  {
    key: "sample-middlemarch",
    title: "Middlemarch",
    author: "George Eliot",
    year: 1871,
    pages: 880,
    subject: "Literary fiction",
    description:
      "In a provincial English town, the idealistic Dorothea Brooke and the ambitious young doctor Tertius Lydgate each marry in haste, and learn how far good intentions can carry a life.",
    progress: 0.42,
  },
  {
    key: "sample-moby-dick",
    title: "Moby-Dick",
    author: "Herman Melville",
    year: 1851,
    pages: 635,
    subject: "Adventure",
    description:
      "Ishmael signs on to the whaler Pequod, only to find that Captain Ahab has one purpose: to hunt down the white whale that took his leg.",
    progress: 0.18,
  },
  {
    key: "sample-mrs-dalloway",
    title: "Mrs Dalloway",
    author: "Virginia Woolf",
    year: 1925,
    pages: 194,
    subject: "Modernist fiction",
    description:
      "A single June day in London, as Clarissa Dalloway prepares for her party and the lives around her drift in and out of view.",
    progress: 0.73,
  },
  {
    key: "sample-pride",
    title: "Pride and Prejudice",
    author: "Jane Austen",
    year: 1813,
    pages: 432,
    subject: "Romance",
    description:
      "Elizabeth Bennet trades sharp words with the proud Mr Darcy, and both discover how badly first impressions can mislead.",
  },
  {
    key: "sample-crime",
    title: "Crime and Punishment",
    author: "Fyodor Dostoevsky",
    year: 1866,
    pages: 671,
    subject: "Psychological fiction",
    description:
      "A penniless former student in St Petersburg commits a murder he believes is justified, and is undone by his own conscience.",
  },
  {
    key: "sample-jane-eyre",
    title: "Jane Eyre",
    author: "Charlotte Brontë",
    year: 1847,
    pages: 532,
    subject: "Gothic fiction",
    description:
      "An orphaned governess at Thornfield Hall falls in love with her brooding employer, whose house keeps a secret.",
  },
  {
    key: "sample-walden",
    title: "Walden",
    author: "Henry David Thoreau",
    year: 1854,
    pages: 352,
    subject: "Essays",
    description:
      "Two years in a cabin by a Massachusetts pond become a reflection on simple living, nature and self-reliance.",
  },
  {
    key: "sample-frankenstein",
    title: "Frankenstein",
    author: "Mary Shelley",
    year: 1818,
    pages: 280,
    subject: "Gothic fiction",
    description:
      "Victor Frankenstein gives life to a creature and then abandons it, with consequences that pursue him across Europe.",
  },
  {
    key: "sample-anna",
    title: "Anna Karenina",
    author: "Leo Tolstoy",
    year: 1878,
    pages: 864,
    subject: "Literary fiction",
    description:
      "Anna's love affair with Count Vronsky sets her against Russian society, while Levin searches for meaning on his country estate.",
  },
  {
    key: "sample-monte-cristo",
    title: "The Count of Monte Cristo",
    author: "Alexandre Dumas",
    year: 1844,
    pages: 1276,
    subject: "Adventure",
    description:
      "Wrongly imprisoned for fourteen years, Edmond Dantès escapes, finds a fortune, and returns to Paris with a new name and a plan.",
  },
  {
    key: "sample-gatsby",
    title: "The Great Gatsby",
    author: "F. Scott Fitzgerald",
    year: 1925,
    pages: 180,
    subject: "Literary fiction",
    description:
      "Nick Carraway watches his mysterious neighbour throw lavish parties on Long Island in pursuit of a love from his past.",
  },
  {
    key: "sample-wuthering",
    title: "Wuthering Heights",
    author: "Emily Brontë",
    year: 1847,
    pages: 416,
    subject: "Gothic fiction",
    description:
      "On the Yorkshire moors, the passion between Catherine Earnshaw and the foundling Heathcliff marks two families for a generation.",
  },
];
