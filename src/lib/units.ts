export default [
	{
		id: "millimeters",
		title: "Millimeters",
		shortTitle: "mm",
	},
	{
		id: "centimeters",
		title: "Centimeters",
		shortTitle: "cm",
	},
	{
		id: "inches",
		title: "Inches",
		shortTitle: "in",
	},
];

export function displayMm(value: number) {
	let num = value;
	let unit = "mm";

	if (value > 1000 && value < 100_000) {
		num = value / 10;
		unit = "cm";
	} else if (value < 1_000_000_000) {
		num = value / 100;
		unit = "m";
	} else {
		num = value / 1000;
		unit = "km";
	}

	return Math.round(num).toLocaleString() + " " + unit;
}

export function displayMmToCm(value: number) {
	return Math.round(value / 10).toLocaleString() + " " + "cm";
}

export function displayMm3ToCm3(value: number) {
	const cm3 = value / 1000;
	const formatter = new Intl.NumberFormat("en-US", {
		maximumFractionDigits: cm3 >= 10 ? 0 : 1,
	});

	return `${formatter.format(cm3)} cm³`;
}
