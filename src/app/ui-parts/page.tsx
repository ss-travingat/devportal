import { notFound } from "next/navigation";
import { UiParts } from "./UiParts";

/** Every part the rebuilt screens use, on one page. Only on your own computer: the servers run production builds. */
export default function UiPartsPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <UiParts />;
}
