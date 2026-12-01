import type { Mode } from "@/lib/modes";

export type Example = {
  id: string;
  title: string;
  hint: string;
  mode: Mode;
  text: string;
};

export const examples: readonly Example[] = [
  {
    id: "job",
    title: "Internship post",
    hint: "Hybrid role, stipend, deadline",
    mode: "job",
    text: `Summer product design internship — Northwind Studio, Bengaluru (hybrid, 3 days on site).
12 weeks, 2 openings. Stipend INR 25,000–35,000 per month.
Deadline: 15 April 2026.
You will prototype marketing pages and sit in on client reviews.
Requirements: a portfolio, Figma, and current enrollment in a design program.
Apply: https://northwind.example/interns`,
  },
  {
    id: "event",
    title: "Reading night",
    hint: "Time, place, and a link",
    mode: "event",
    text: `City Lights Reading — Friday 8 May 2026, 7:00 PM to 9:00 PM IST.
Hosted by Paper Lantern Books at 14 Residency Road, Bengaluru. Also streamed.
Free entry. Register: https://lantern.example/reading
A short-story open mic, then a conversation with author Meera Iyer.`,
  },
  {
    id: "receipt",
    title: "Cafe receipt",
    hint: "Line items and a total",
    mode: "receipt",
    text: `CAFE MINT
12 Mar 2026
Filter coffee x2    90
Masala toast x1     80
Subtotal 170
CGST 7.65
SGST 7.65
Total INR 185.30
Paid UPI`,
  },
];
