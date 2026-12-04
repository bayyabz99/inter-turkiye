import { getRequestConfig } from "next-intl/server";
import { messages } from "./messages";

export default getRequestConfig(async () => ({
  locale: "tr",
  messages: messages("tr"),
  timeZone: "Europe/Istanbul",
}));
