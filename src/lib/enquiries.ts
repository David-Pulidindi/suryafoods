import "server-only";
import { randomBytes } from "node:crypto";
import { mutate, readDb } from "./db";
import type { Enquiry } from "./types";
import type { EnquiryInput } from "./validation";

export async function createEnquiry(input: EnquiryInput): Promise<Enquiry> {
  return mutate((db) => {
    const enquiry: Enquiry = {
      id: "e_" + randomBytes(5).toString("hex"),
      name: input.name,
      contact: input.contact,
      type: input.type,
      message: input.message,
      productSlug: input.productSlug,
      handled: false,
      createdAt: new Date().toISOString(),
    };
    db.enquiries.unshift(enquiry);
    return enquiry;
  });
}

export async function listEnquiries(): Promise<Enquiry[]> {
  return (await readDb()).enquiries;
}

export async function setEnquiryHandled(id: string, handled: boolean): Promise<void> {
  await mutate((db) => {
    const e = db.enquiries.find((x) => x.id === id);
    if (e) e.handled = handled;
  });
}

export async function deleteEnquiry(id: string): Promise<void> {
  await mutate((db) => {
    db.enquiries = db.enquiries.filter((x) => x.id !== id);
  });
}
