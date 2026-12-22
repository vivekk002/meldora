export const templatePath = "/dashboard/decisions?template=decision";
export const templateSignup = "/signup?return_to=" + encodeURIComponent(templatePath);

export const storageExample = {
  title: "Choose how to store uploads",
  question: "Where should we store uploaded files?",
  context: "Storing every file in PostgreSQL makes backups grow with each upload.",
  alternatives: ["Keep the files in PostgreSQL", "Store files in object storage and keep metadata in PostgreSQL"],
  outcome: "Stream uploads to object storage. Keep file ownership and permissions in PostgreSQL.",
  rationale: "We can restore the database without copying every file. The trade-off is that we need to clean up abandoned uploads.",
};
