import groups from "../../../data/jain.json";

export const SUBCASTES = groups;

export const CASTE_OPTIONS = ["N/A", ...Object.keys(groups).reverse()];
