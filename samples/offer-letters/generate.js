// Makes the sample offer letters. Every person and address is made up.
// Run with: node samples/offer-letters/generate.js   (needs Playwright)
const { chromium } = require("playwright");
const path = require("node:path");

const style = `
  @page { size: Letter; margin: 0 }
  * { box-sizing: border-box }
  body { margin: 0; font: 11.5pt/1.5 Georgia, "Liberation Serif", serif; color: #222 }
  .page { width: 8.5in; height: 11in; padding: .8in .95in; overflow: hidden; background: #fff }
  header { display: flex; justify-content: space-between; align-items: end; border-bottom: 2px solid #2f5d50; padding-bottom: 10px; margin-bottom: 26px }
  .brand { font: 700 20pt "Liberation Sans", sans-serif; color: #2f5d50 }
  .address { font: 9pt/1.4 "Liberation Sans", sans-serif; text-align: right; color: #555 }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; font: 10.5pt "Liberation Sans", sans-serif }
  td { border: 1px solid #c9d3cf; padding: 7px 10px } td:first-child { width: 34%; background: #f1f5f3; font-weight: 700 }
  .sign { display: flex; gap: 60px; margin-top: 64px } .sign div { flex: 1; border-top: 1px solid #555; padding-top: 5px; font-size: 10pt; position: relative }
  .ink { position: absolute; top: -34px; left: 8px; font: italic 21pt "Z003", "URW Chancery L", cursive; color: #1d3a7a }
`;

const page = (body) => `<style>${style}</style><div class="page">
  <header><div class="brand">Larkfield Goods</div>
  <div class="address">410 Canal Row, Chicago, IL<br>people@larkfieldgoods.example</div></header>${body}</div>`;

const signatures = (newHire, signedOn) => `<div class="sign">
  <div><span class="ink">Erin Walsh</span>Erin Walsh, Head of People</div>
  <div><span class="ink">${newHire}</span>${newHire}, signed ${signedOn}</div></div>`;

const maria = page(`
  <p>December 14, 2026</p><p>Dear Maria Lopez,</p>
  <p>We are delighted to offer you a position at Larkfield Goods. The main terms are below.</p>
  <table>
    <tr><td>Full name</td><td>Maria Lopez</td></tr>
    <tr><td>Personal email</td><td>maria.lopez@example.com</td></tr>
    <tr><td>Job title</td><td>Digital Merchandiser</td></tr>
    <tr><td>Department</td><td>E-commerce</td></tr>
    <tr><td>Location</td><td>Chicago</td></tr>
    <tr><td>Start date</td><td>Monday, March 1, 2027</td></tr>
    <tr><td>Reports to</td><td>Priya Nair</td></tr>
    <tr><td>Annual salary</td><td>$64,000</td></tr>
  </table>
  <p>You will plan how our products are presented online, keep the catalog accurate and work with
  Marketing on seasonal launches. This offer depends on proof of your right to work.</p>
  <p>To accept, please sign and return this letter by December 23, 2026.</p>
  <p>We look forward to working with you.</p>${signatures("Maria Lopez", "December 17, 2026")}`);

const daniel = page(`
  <p>December 15, 2026</p><p>Dear Daniel Okafor,</p>
  <p>Thank you for meeting the team last week. We are pleased to offer you the position of
  Warehouse Shift Lead in our Fulfillment department.</p>
  <p>You will report to Tomas Berg and start on March 8, 2027. Your annual salary will be $58,500,
  paid twice a month.</p>
  <p>You will run the evening shift, look after a team of twelve and keep orders leaving on time.
  This offer depends on proof of your right to work.</p>
  <p>Please sign and return this letter by December 23, 2026.</p>
  <p>Welcome aboard.</p>${signatures("Daniel Okafor", "December 18, 2026")}`);

(async () => {
  const browser = await chromium.launch();
  const save = async (name, html) => {
    const tab = await browser.newPage();
    await tab.setContent(html);
    await tab.pdf({ path: path.join(__dirname, name), preferCSSPageSize: true, printBackground: true });
    await tab.close();
  };
  await save("maria-lopez.pdf", maria);
  await save("daniel-okafor.pdf", daniel);

  // A hopeless scan: the page as a tiny, blurred, crooked picture with no text behind it.
  const camera = await browser.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 0.12 });
  await camera.setContent(daniel);
  const picture = (await camera.screenshot({ type: "jpeg", quality: 20 })).toString("base64");
  await save("unreadable-scan.pdf", `<style>@page{size:Letter;margin:0}body{margin:0;background:#999}
    img{width:8.5in;height:10.9in;filter:blur(14px) contrast(.5);transform:rotate(7deg)}</style>
    <img src="data:image/jpeg;base64,${picture}">`);

  const preview = await browser.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 });
  await preview.setContent(maria);
  await preview.screenshot({ path: path.join(__dirname, "../../docs/images/offer-letter.png") });
  await browser.close();
})();
