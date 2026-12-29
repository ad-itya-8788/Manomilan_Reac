import { icons } from "./receiptIcons";
export type Registration = {
    id: number;
    registration_id: string;
    receipt_no: string;
    receipt_date: string;
    candidate_name: string;
    mobile?: string;
    profile_for?: string;
    city?: string;
    registered_at?: string;
    event_name: string;
    event_start_date?: string;
    venue?: string;
    currency: string;
    registration_fee: number;
    booklet_required: boolean;
    booklet_fee: number;
    amount: number;
    payment_status: string;
    receipt_available: boolean;
    payment_submitted: boolean;
};
export const available = (r: Registration) =>
    r.payment_status === "paid" && r.receipt_available === true;
export const money = (v: number, currency: string) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency || "INR",
    }).format(v);
export const date = (v?: string) =>
    v
        ? new Date(v.length === 10 ? v + "T12:00:00" : v).toLocaleDateString(
              "en-IN",
              { day: "2-digit", month: "short", year: "numeric" },
          )
        : "Not available";
const escape = (value: unknown) =>
    String(value ?? "-")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
export function receiptHtml(r: Registration, logo: string, qr: string) {
    if (!available(r)) throw Error("Receipt unavailable");
    const rows = [
        [icons.CalendarDays, "Receipt Date", r.receipt_date],
        [icons.UserRound, "Candidate Name", r.candidate_name],
        [icons.Phone, "Mobile Number", r.mobile],
        [icons.UsersRound, "Profile For", r.profile_for],
        [icons.MapPin, "City", r.city],
        [
            icons.IndianRupee,
            "Registration Fee",
            money(r.registration_fee, r.currency),
        ],
        [
            icons.BookOpen,
            "Booklet Required",
            r.booklet_required ? "Yes - requested" : "No - not requested",
        ],
        [
            icons.BookOpen,
            "Booklet Fee",
            r.booklet_required
                ? money(r.booklet_fee, r.currency)
                : "Not included",
        ],
        [
            icons.IndianRupee,
            r.booklet_required
                ? "Total incl. booklet"
                : "Total without booklet",
            money(r.amount, r.currency),
        ],
    ];
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=588"><style>
@page{size:A4;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body,p,h1{margin:0}body{background:white}strong{overflow-wrap:anywhere}
.candidate-receipt-export {
  box-sizing: border-box;
  width: 588px;
  margin: 0 auto;
  padding: 0 14px 28px;
  overflow: hidden;
  color: #28151d;
  border: 1px solid #e8dfe4;
  border-radius: 8px;
  background: #f7f3f5;
  font-family: Arial, Helvetica, sans-serif;
}

.candidate-receipt-export-head {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 18px;
  height: 88px;
  margin: 0 -14px;
  padding: 10px 46px;
  color: #fff;
  background:
    radial-gradient(ellipse at 90% 118%, transparent 0 29%, rgba(255, 38, 132, 0.66) 29.5% 30.5%, transparent 31% 39%, rgba(255, 38, 132, 0.42) 39.5% 40.5%, transparent 41%),
    linear-gradient(116deg, #a50042 0%, #65072e 61%, #b80d57 100%);
}

.candidate-receipt-export-head::after {
  position: absolute;
  right: -66px;
  bottom: -108px;
  width: 430px;
  height: 218px;
  border: 2px solid rgba(255, 68, 151, 0.6);
  border-radius: 50%;
  box-shadow:
    0 -18px 0 -1px rgba(255, 68, 151, 0.45),
    0 -36px 0 -1px rgba(255, 68, 151, 0.32);
  content: "";
  transform: rotate(-18deg);
}

.candidate-receipt-export-logo {
  position: relative;
  z-index: 1;
  width: 116px;
  height: 64px;
  flex: 0 0 116px;
  padding-right: 17px;
  border-right: 2px solid rgba(255, 255, 255, 0.75);
}

.candidate-receipt-export-head img {
  width: 99px;
  height: 58px;
  padding: 4px 8px;
  object-fit: contain;
  border-radius: 50%;
  background: #fff;
}

.candidate-receipt-export-head div {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.candidate-receipt-export-head strong {
  font-size: 23px;
  line-height: 1.1;
}

.candidate-receipt-export-head span {
  font-size: 12px;
}

.candidate-receipt-paper-card {
  position: relative;
  z-index: 2;
  margin: 12px 0 0;
  overflow: hidden;
  border: 1px solid #eadfe5;
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 9px 24px rgba(79, 24, 48, 0.13);
}

.candidate-receipt-export-body {
  padding: 17px 20px 0;
}

.candidate-receipt-export-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 15px;
  border-bottom: 2px solid #efb5cd;
}

.candidate-receipt-export-title h1 {
  margin: 0;
  color: #24131b;
  font-size: 23px;
  text-transform: capitalize;
}

.candidate-receipt-export-title > span {
  padding: 8px 11px;
  border-radius: 10px;
  color: #8c0c43;
  background: #ffe4ef;
  font-size: 11px;
}

.candidate-receipt-export-rows {
  margin-top: 8px;
}

.candidate-receipt-export-rows > div {
  display: grid;
  grid-template-columns: 42px 121px 14px 1fr;
  align-items: center;
  min-height: 32px;
  border-bottom: 1px solid #f0dce5;
  font-size: 11px;
}

.candidate-receipt-export-rows span {
  color: #5b5360;
}

.candidate-receipt-row-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 28px;
  border-radius: 8px;
  color: #a00046 !important;
  background: #ffe4ef;
}

.candidate-receipt-row-icon svg {
  stroke-width: 2.2;
}

.candidate-receipt-export-rows strong {
  color: #30232a;
}

.candidate-receipt-paid {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  padding: 4px 8px;
  border-radius: 8px;
  color: #087c28 !important;
  background: #d9f6df;
}

.candidate-receipt-paid svg {
  stroke-width: 3;
}

.candidate-receipt-thanks {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  margin: 18px 0 9px;
  padding: 10px;
  border-radius: 11px;
  color: #a00046;
  background: #ffe0ed;
  font-size: 11px;
  font-weight: 700;
  text-align: center;
}

.candidate-receipt-note {
  margin: 0;
  color: #706976;
  font-size: 9px;
  font-style: italic;
  text-align: center;
}

.candidate-receipt-export-foot {
  display: flex;
  align-items: center;
  gap: 0;
  height: 114px;
  margin-top: 21px;
  padding: 15px 20px 0;
  border-top: 2px solid #f5d6e2;
}

.candidate-receipt-export-foot > img:first-child {
  width: 108px;
  height: 66px;
  object-fit: contain;
}

.candidate-receipt-export-foot > img:last-child {
  width: 70px;
  height: 70px;
  object-fit: contain;
}

.candidate-receipt-export-foot div {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  margin: 0 10px;
  padding: 5px 12px;
  border-right: 2px solid #e890b2;
  border-left: 2px solid #e890b2;
  text-align: center;
}

.candidate-receipt-export-foot strong {
  color: #7f123b;
  font-size: 12px;
}

.candidate-receipt-export-foot span {
  font-size: 8px;
}


@media print{.candidate-receipt-export{zoom:1.26}body{padding-top:15px}}
</style></head><body>
<div class="candidate-receipt-export">
<header class="candidate-receipt-export-head"><span class="candidate-receipt-export-logo"><img src="${logo}"></span><div><strong>Aaryans Manomilan</strong><span>Melava Registration Receipt</span></div></header>
<div class="candidate-receipt-paper-card"><main class="candidate-receipt-export-body">
<div class="candidate-receipt-export-title"><h1>Payment Receipt</h1><span>Receipt No. <strong>${escape(r.receipt_no)}</strong></span></div>
<div class="candidate-receipt-export-rows">
${rows.map(([icon, label, value]) => `<div><span class="candidate-receipt-row-icon">${icon}</span><span>${label}</span><b>:</b><strong>${escape(value)}</strong></div>`).join("")}
<div><span class="candidate-receipt-row-icon">${icons.ShieldCheck}</span><span>Payment Status</span><b>:</b><strong class="candidate-receipt-paid">${icons.CheckCircle2} PAID &amp; VERIFIED</strong></div></div>
<p class="candidate-receipt-thanks">${icons.CheckCircle2} Thank you for registering with Aaryans Manomilan.</p>
<p class="candidate-receipt-note">This is a computer generated receipt and does not require a physical signature.</p></main>
<footer class="candidate-receipt-export-foot"><img src="${logo}"><div><strong>AARYANS MANOMILAN</strong><span>7030932526 &nbsp;|&nbsp; www.aaryansmanomilan.com</span></div><img src="${qr}"></footer></div></div></body></html>`;
}
