export const businesses = ["Camera & Production", "Mining", "Lab & Pharmacy"];
export const types = [
  ["Camera rental", "Video shoot", "Directing"],
  ["Extraction", "Delivery", "Maintenance"],
  ["Lab order", "Pharmacy order", "Restock"],
];
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function sample() {
  let rows = [];
  function add(b, kind, title, amount, date, extra = {}) {
    rows.push({
      id: crypto.randomUUID(),
      b,
      kind,
      title,
      amount,
      date: day(date),
      notes: "",
      ...extra,
    });
  }
  const names = [
    "Commercial shoot",
    "Gold concentrate sale",
    "Pharmacy sales",
    "Equipment rental",
    "Ore shipment",
    "Lab services",
  ];
  for (let j = 0; j < 30; j++) {
    let b = j % 3;
    add(
      b,
      "Income",
      names[j % 6],
      [145, 220, 87, 105, 255, 110, 65, 178, 93, 138, 223, 80, 55, 167, 130][
        j % 15
      ] * 10000,
      -j,
    );
    add(
      b,
      "Expense",
      ["Studio costs", "Site supplies", "Wholesale stock"][b],
      (28 + ((j * 17) % 63)) * 10000,
      -j,
    );
  }
  [
    ["Studio campaign shoot", "09:00", 0, 1],
    ["Site inspection", "11:30", 1, 2],
    ["Supplier delivery", "14:00", 2, 2],
    ["Sony FX3 return", "16:30", 0, 0],
    ["Ore collection", "10:00", 1, 1],
  ].forEach(([title, time, b, n], j) =>
    add(b, "Job", title, 0, j === 4 ? 1 : 0, {
      time,
      type: types[b][n],
      status: "Scheduled",
    }),
  );
  ["Sony FX3", "Safety helmets", "Sample containers"].forEach((name, b) =>
    add(b, "Stock", name, [3, 40, 12][b], 0, { minimum: [1, 10, 15][b] }),
  );
  return rows;
}
