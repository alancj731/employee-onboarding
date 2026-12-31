import { describe, expect, it } from "vitest";
import { extractDetails, parseDate } from "../src/lib/letter";

const TABLE_LETTER = {
  lines: ["January 8, 2027", "Dear Maria Lopez,", "people@larkfieldgoods.example", "Annual salary", "$64,000"],
  rows: [
    ["Full name", "Maria Lopez"],
    ["Personal email", "maria.lopez@example.com"],
    ["Job title", "Digital Merchandiser"],
    ["Department", "E-commerce"],
    ["Location", "Chicago"],
    ["Start date", "Monday, March 1, 2027"],
    ["Reports to", "Priya Nair"],
    ["Annual salary", "$64,000"],
  ],
};

describe("extractDetails", () => {
  it("reads every detail from a letter with a table", () => {
    const result = extractDetails(TABLE_LETTER);
    expect(result.status).toBe("read");
    expect(result.missing).toEqual([]);
    expect(result.details).toEqual({
      fullName: "Maria Lopez",
      personalEmail: "maria.lopez@example.com",
      jobTitle: "Digital Merchandiser",
      department: "E-commerce",
      location: "Chicago",
      startDate: "2027-03-01",
      managerName: "Priya Nair",
    });
  });

  it("never returns the salary", () => {
    expect(JSON.stringify(extractDetails(TABLE_LETTER))).not.toMatch(/64,000|salary/i);
  });

  it("reads a letter written as sentences, and says what is missing", () => {
    const result = extractDetails({
      lines: [
        "January 12, 2027",
        "Dear Daniel Okafor,",
        "We are pleased to offer you the position of Warehouse Shift Lead in our Fulfillment department.",
        "You will report to Tomas Berg and start on March 8, 2027. Your annual salary will be $58,500.",
      ],
      rows: [],
    });
    expect(result.status).toBe("partial");
    expect(result.details).toMatchObject({
      fullName: "Daniel Okafor",
      jobTitle: "Warehouse Shift Lead",
      department: "Fulfillment",
      startDate: "2027-03-08",
      managerName: "Tomas Berg",
    });
    expect(result.missing).toEqual(["personalEmail", "location"]);
    expect(result.message).toBe("Not found in the letter: personal email, location. Please type in the rest.");
  });

  it("does not take the company's own address for the New Hire's", () => {
    expect(extractDetails({ lines: ["people@larkfieldgoods.example"], rows: [] }).details.personalEmail).toBe("");
  });

  it("reads 'Label: value' lines and names with accents", () => {
    const { details } = extractDetails({ lines: ["Full name: José Muñoz", "Start date: 1 March 2027"], rows: [] });
    expect(details).toMatchObject({ fullName: "José Muñoz", startDate: "2027-03-01" });
  });

  it("does not mistake the date on the letter for the start date", () => {
    expect(extractDetails({ lines: ["January 12, 2027", "Dear Ana Reyes,"], rows: [] }).details.startDate).toBe("");
  });

  it("reports an empty letter as unreadable", () => {
    expect(extractDetails({ lines: [], rows: [] }).status).toBe("unreadable");
  });
});

describe("parseDate", () => {
  it.each([
    ["March 1, 2027", "2027-03-01"],
    ["Mar. 1st 2027", "2027-03-01"],
    ["1st March 2027", "2027-03-01"],
    ["2027-03-01", "2027-03-01"],
    ["March 31, 2027", "2027-03-31"],
    ["February 30, 2027", ""],
    ["03/04/2027", ""],
    ["soon", ""],
  ])("%s", (text, expected) => expect(parseDate(text)).toBe(expected));
});
