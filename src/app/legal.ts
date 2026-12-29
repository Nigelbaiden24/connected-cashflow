// The app's privacy, terms and risk wording. It describes what the app really does, so change it when the app changes.
import { CONTACT_EMAIL, PARENT_BRAND } from "@/lib/brand";

/** Only the owner can supply these. Until they are filled in the pages leave them out, and `npm run store:check` refuses a store build. */
export const OWNER = {
  /** The company's registered name, or the owner's own full name while there is no company. */
  legalName: "",
  address: "",
  icoNumber: "",
};
export const UPDATED = "28 December 2026";
export const CONTACT_PHONE = "+44 20 8153 4528";

export interface Section { title: string; text: string[] }

export const RISK_LINE = "Crypto is high risk. You could lose all the money you put in. FlowPulse gives information, not advice.";

export const RISK: Section[] = [
  { title: "Information, not advice", text: ["FlowPulse shows market facts, alerts and research for general information. It doesn't know your circumstances, and nothing in it is a recommendation to buy, sell or hold anything, or an offer or invitation to invest."] },
  { title: "You could lose everything", text: ["Prices of cryptoassets can fall sharply and without warning. Coins can also be lost through hacks, scams, failed exchanges or lost passwords, and there may be no way to get them back. You may not be able to sell when you want to."] },
  { title: "Little protection", text: [`${PARENT_BRAND} is not authorised or regulated by the Financial Conduct Authority. The Financial Services Compensation Scheme and the Financial Ombudsman Service are unlikely to be able to help you.`] },
  { title: "Prices can be wrong or late", text: ["Prices come from other companies and can be delayed, missing or mistaken. Alerts can arrive late or not at all. Don't rely on them for a decision that has to be made at a certain time."] },
  { title: "Past prices", text: ["What a price did before is not a reliable guide to what it will do next. Older reports are kept as a record and are not brought up to date."] },
  { title: "What FlowPulse can't do", text: ["You can't buy, sell, send or store cryptoassets in FlowPulse. We never ask for your wallet's recovery phrase or private keys. Anyone who does is trying to steal from you."] },
];

const owner = OWNER.legalName ? `${PARENT_BRAND} is a trading name of ${OWNER.legalName}${OWNER.address ? `, ${OWNER.address}` : ""}.${OWNER.icoNumber ? ` Our registration number with the Information Commissioner's Office is ${OWNER.icoNumber}.` : ""} ` : "";

export const PRIVACY: Section[] = [
  { title: "Who we are", text: [`${owner}FlowPulse is run by ${PARENT_BRAND}, which decides how and why your information is used. For anything about your information, email ${CONTACT_EMAIL}.`] },
  { title: "Without an account", text: ["You can read prices, guides and risk information without signing in. The companies that host FlowPulse keep short technical records of visits, including internet addresses, to run it and keep it secure."] },
  { title: "With an account", text: ["We keep your name, email address, the coins you watch, your alert settings and other choices you save, your mobile number if you ask for text alerts, when you agreed to emails or texts, and records of signing in. Your password is stored in a form we can't read. If you write to us, we keep your message."] },
  { title: "Notifications", text: ["If you turn notifications on, we keep an identifier for your device so that they reach it, along with the type of device and when it was last used. Turn them off in FlowPulse or in your device's settings at any time. FlowPulse works without them."] },
  { title: "What we don't do", text: ["We don't sell your information, show adverts or track you across other companies' apps and websites. We don't ask for your location, contacts, photos, camera or microphone."] },
  { title: "Why we use it", text: ["We use it to provide the service you signed up for, to keep it secure and prevent fraud, to answer you, and to meet our legal duties. Notifications are sent only if you agree."] },
  { title: "Who handles it for us", text: ["Supabase and Lovable (database, sign-in and hosting), OneSignal, Apple and Google (delivering notifications), and our email and phone providers. Some of them may handle information outside the UK, including in the United States, under protections that UK law accepts."] },
  { title: "How long we keep it", text: ["Account information is kept while your account is open. When you delete your account it is removed straight away, except records we must keep by law, such as payments, which are kept for six years after the end of the financial year they belong to. Copies in backups are overwritten in time."] },
  { title: "Your rights", text: [`You can ask for a copy of your information, or ask us to correct, delete, limit or move it, and you can object to how we use it. Email ${CONTACT_EMAIL}. It is free, and we normally reply within one month. You can also complain to the Information Commissioner's Office at ico.org.uk.`] },
  { title: "Age", text: ["FlowPulse is for adults aged 18 or over."] },
];

export const TERMS: Section[] = [
  { title: "Using FlowPulse", text: ["FlowPulse is for people aged 18 or over, for their own information. Keep your password and authenticator codes to yourself, and tell us if you think someone else has used your account."] },
  { title: "What you may do with it", text: ["You may read and save what you find here for your own use. Please don't copy, sell or republish the reports, or collect the content automatically, without our written permission."] },
  { title: "No advice", text: ["Everything here is general information. Decisions are yours. Take independent professional advice if you are unsure."] },
  { title: "Availability", text: ["We work to keep FlowPulse running and correct, but we can't promise that it will always be available or free of mistakes."] },
  { title: "Ending your account", text: ["You can delete your account at any time from the Account screen. We may close an account that is used to break the law or these terms."] },
  { title: "Your legal rights", text: ["Nothing here takes away rights the law gives you as a consumer. The law of England and Wales applies, and if you live elsewhere in the UK you can also use your local courts."] },
];
