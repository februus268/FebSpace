export const categories = [
  "All documents",
  "Study notes",
  "Resumes & CVs",
  "Notion systems",
  "UI kits",
];
export const formats = ["PDF", "Notion", "Figma"];
export type Product = {
  id: number;
  title: string;
  category: number;
  format: string;
  detail: string;
  price: number;
  art: number;
};
const featured: [string, number, string, number][] = [
  ["System design notes", 1, "48 pages", 12],
  ["Semester planner", 3, "5 databases", 9],
  ["One-page resume", 2, "2 layouts", 6],
  ["Mono UI kit", 4, "120 components", 24],
  ["Thesis template", 1, "32 pages", 11],
  ["Habit tracker", 3, "3 databases", 5],
  ["Wireframe flows", 4, "32 screens", 18],
  ["Freelance invoice", 2, "4 layouts", 7],
  ["SQL query patterns", 1, "36 pages", 10],
  ["Job search board", 3, "4 databases", 8],
  ["Engineer resume set", 2, "5 layouts", 12],
];
function product(
  id: number,
  title: string,
  category: number,
  detail: string,
  price: number,
  art: number,
): Product {
  return {
    id,
    title,
    category,
    detail,
    price,
    art,
    format:
      formats[
        art === 1 || category === 3 ? 1 : category === 4 || art === 10 ? 2 : 0
      ],
  };
}
export const products = featured.map(([title, c, d, p], id) =>
  product(id, title, c, d, p, id),
);
// Additional sample documents for pagination and filters
const subjects = [
  "Algorithms|Networking|Data structures|Operating systems|Calculus|Discrete math|Statistics|Machine learning|Databases|Linux|Computer architecture|TypeScript|Java|Python|Cloud computing|Security|Linear algebra|Distributed systems|Data analysis",
  "Graduate CV|Designer CV|Internship resume|Research CV|Academic CV|Portfolio resume|Product manager CV|Developer CV|Writer CV",
  "Reading list|Course planner|Weekly planner|Expense tracker|Project dashboard|Task manager|Content planner|Fitness tracker|Travel planner|Team calendar|Client portal|Exam planner|Personal journal|Goal tracker|Daily agenda",
  "Dashboard kit|Mobile UI kit|Storefront kit|Icon set|Form components|Pricing screens|Onboarding kit|Profile screens|Checkout flows|Navigation kit",
];
subjects.forEach((list, i) =>
  list.split("|").forEach((name, j) => {
    const art = [j < 6 ? 1 : 8, j === 0 ? 10 : 2, 1, 3][i],
      id = products.length;
    products.push(
      product(
        id,
        name + (i === 0 ? " notes" : ""),
        i + 1,
        products[art].detail,
        id >= 60 ? 24 : id < 18 || id % 2 === 0 ? 8 : 14,
        art,
      ),
    );
  }),
);
export const bundle = product(
  64,
  "The semester bundle",
  1,
  "6 documents",
  30,
  0,
);
export const editable = product(
  65,
  "System design notes",
  1,
  "Full Editable Bundle",
  20,
  0,
);
export const inventory = [...products, bundle, editable];
export const money = (n: number) => "$" + n.toFixed(2);
export const image = (item: Product) =>
  item.art < 8
    ? "/art/home" + item.art + ".webp"
    : "/art/shop" + item.art + ".svg";
