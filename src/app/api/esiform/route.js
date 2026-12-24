import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getEsiFormEnabled } from "@/lib/esiFormSettings";

export const runtime = "nodejs";

const MAX_IMAGE_SIZE = 100 * 1024;
const MAX_REQUEST_SIZE = 2 * 1024 * 1024;

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function asDate(value) {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

function toUpperText(value) {
  return typeof value === "string" ? value.trim().toUpperCase() : value;
}

export async function POST(request) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_REQUEST_SIZE) {
    return NextResponse.json({ error: "The form upload is too large." }, { status: 413 });
  }

  let attemptedData;
  try {
    if (!(await getEsiFormEnabled())) {
      return NextResponse.json(
        { error: "This page has been temporarily disabled by the administrator." },
        { status: 404 },
      );
    }

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: "The form upload is malformed." }, { status: 400 });
    }
    const rawDetails = formData.get("details");
    if (typeof rawDetails !== "string") {
      return NextResponse.json({ error: "Form details are missing." }, { status: 400 });
    }

    let details;
    try {
      details = JSON.parse(rawDetails);
    } catch {
      return NextResponse.json({ error: "Form details are invalid." }, { status: 400 });
    }

    if (!details || typeof details !== "object" || Array.isArray(details)) {
      return NextResponse.json({ error: "Form details are invalid." }, { status: 400 });
    }

    const requiredText = [
      "employeeId", "employeeName", "gender", "mobileNumber", "aadharNumber",
      "maritalStatus", "address", "state", "pincode", "fatherName", "motherName",
    ];
    if (requiredText.some((key) => typeof details[key] !== "string" || !details[key].trim())) {
      return NextResponse.json({ error: "Complete all required form details." }, { status: 400 });
    }
    const bankFields = ["bankName", "bankAccNum", "ifscCode", "branchName"];
    if (bankFields.some((key) => details[key] != null &&
      (typeof details[key] !== "string" || details[key].length > 50))) {
      return NextResponse.json({ error: "Bank details must be 50 characters or fewer." }, { status: 400 });
    }
    const limitedTextFields = [
      ["employeeName", "Employee name", 200],
      ["fatherName", "Father name", 200],
      ["motherName", "Mother name", 200],
      ...(details.maritalStatus === "Married" ? [["spouseName", "Spouse name", 200]] : []),
    ];
    const oversizedField = limitedTextFields.find(([key, , maxLength]) =>
      typeof details[key] === "string" && details[key].length > maxLength);
    if (oversizedField) {
      return NextResponse.json(
        { error: `${oversizedField[1]} must be ${oversizedField[2]} characters or fewer.` },
        { status: 400 },
      );
    }
    if (details.employeeId.trim().length !== 6) {
      return NextResponse.json({ error: "Employee ID must be exactly 6 characters." }, { status: 400 });
    }
    if (!isValidDate(details.dateOfJoining) || !isValidDate(details.dateOfBirth)) {
      return NextResponse.json({ error: "Enter valid employee dates." }, { status: 400 });
    }
    if (!/^[6-9]\d{9}$/.test(details.mobileNumber) ||
      typeof details.aadharNumber !== "string" || !/^\d{12}$/.test(details.aadharNumber) ||
      !/^\d{6}$/.test(details.pincode)) {
      return NextResponse.json({ error: "Mobile, Aadhaar, or pincode is invalid." }, { status: 400 });
    }
    const existingEmployeeId = await prisma.esiEmployee.findUnique({
      where: { EmpID: details.employeeId.trim() },
      select: { EmpID: true },
    });
    if (existingEmployeeId) {
      return NextResponse.json(
        { error: "Already registered with this employee ID." },
        { status: 409 },
      );
    }
    const existingAadhar = await prisma.esiEmployee.findFirst({
      where: { AadharNo: details.aadharNumber },
      select: { EmpID: true },
    });
    if (existingAadhar) {
      return NextResponse.json(
        { error: "Already registered with this Aadhaar number." },
        { status: 409 },
      );
    }
    if (details.hasPreviousEsi === true &&
      (typeof details.previousEsiNumber !== "string" || !/^\d{1,20}$/.test(details.previousEsiNumber))) {
      return NextResponse.json({ error: "Previous ESI number must contain between 1 and 20 digits." }, { status: 400 });
    }

    const childCount = Number(details.childCount);
    if (!Number.isInteger(childCount) || childCount < 0 || childCount > 5 ||
      !Array.isArray(details.children) || details.children.length !== childCount) {
      return NextResponse.json({ error: "Child details are invalid." }, { status: 400 });
    }
    if (details.children.some((child) =>
      !child || typeof child.name !== "string" || !child.name.trim() || !isValidDate(child.dateOfBirth))) {
      return NextResponse.json({ error: "Complete every child's name and date of birth." }, { status: 400 });
    }
    if (details.children.some((child) => child.name.length > 200)) {
      return NextResponse.json({ error: "Child names must be 200 characters or fewer." }, { status: 400 });
    }

    const married = details.maritalStatus === "Married";
    if (married && (typeof details.spouseName !== "string" || !details.spouseName.trim() ||
      !isValidDate(details.spouseDateOfBirth))) {
      return NextResponse.json({ error: "Complete the spouse details." }, { status: 400 });
    }
    if (typeof details.includesParents !== "boolean") {
      return NextResponse.json({ error: "Parent inclusion selection is required." }, { status: 400 });
    }

    const fatherDob = typeof details.fatherDateOfBirth === "string" ? details.fatherDateOfBirth.trim() : "";
    const motherDob = typeof details.motherDateOfBirth === "string" ? details.motherDateOfBirth.trim() : "";

    if (details.includesParents) {
      if (fatherDob && !isValidDate(fatherDob)) {
        return NextResponse.json({ error: "Enter a valid father's date of birth." }, { status: 400 });
      }
      if (motherDob && !isValidDate(motherDob)) {
        return NextResponse.json({ error: "Enter a valid mother's date of birth." }, { status: 400 });
      }

      const fatherPhoto = formData.get("fatherPhoto");
      const motherPhoto = formData.get("motherPhoto");
      const fatherStarted = Boolean(fatherDob || (fatherPhoto instanceof File && fatherPhoto.size > 0));
      const motherStarted = Boolean(motherDob || (motherPhoto instanceof File && motherPhoto.size > 0));

      if (!fatherStarted && !motherStarted) {
        return NextResponse.json({ error: "Select at least one parent." }, { status: 400 });
      }
      if (fatherStarted && (!fatherDob || !(fatherPhoto instanceof File) || fatherPhoto.size === 0)) {
        return NextResponse.json({ error: "Enter the father's date of birth and upload the father's photo." }, { status: 400 });
      }
      if (motherStarted && (!motherDob || !(motherPhoto instanceof File) || motherPhoto.size === 0)) {
        return NextResponse.json({ error: "Enter the mother's date of birth and upload the mother's photo." }, { status: 400 });
      }
    }

    const imageNames = [
      "photo",
      ...(married ? ["spousePhoto"] : []),
      ...Array.from({ length: childCount }, (_, index) => `child${index + 1}Photo`),
      ...(details.includesParents && fatherDob ? ["fatherPhoto"] : []),
      ...(details.includesParents && motherDob ? ["motherPhoto"] : []),
    ];
    const images = {};
    for (const name of imageNames) {
      const file = formData.get(name);
      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.json({ error: `The ${name} image is required.` }, { status: 400 });
      }
      if (file.size >= MAX_IMAGE_SIZE) {
        return NextResponse.json({ error: `The ${name} image must be smaller than 100 KB.` }, { status: 400 });
      }
      if (file.type !== "image/jpeg") {
        return NextResponse.json({ error: `The ${name} image must be a compressed JPEG.` }, { status: 400 });
      }
      images[name] = { data: Buffer.from(await file.arrayBuffer()), mimeType: file.type };
    }

    const data = {
      EmpID: toUpperText(details.employeeId),
      EmpName: toUpperText(details.employeeName),
      DOJ: asDate(details.dateOfJoining),
      DOB: asDate(details.dateOfBirth),
      Gender: details.gender,
      MobileNo: details.mobileNumber,
      AadharNo: details.aadharNumber,
      MaritalStatus: details.maritalStatus,
      HasPrevESI: details.hasPreviousEsi === true,
      PrevESINo: details.hasPreviousEsi ? details.previousEsiNumber : null,
      Address: toUpperText(details.address),
      State: details.state,
      Pincode: details.pincode,
      BankName: toUpperText(details.bankName || "") || null,
      BankAccNum: toUpperText(details.bankAccNum || "") || null,
      IFSCCode: toUpperText(details.ifscCode || "") || null,
      BranchName: toUpperText(details.branchName || "") || null,
      EmpImg: images.photo.data,
      PhotographMimeType: images.photo.mimeType,
      FatherName: toUpperText(details.fatherName),
      MotherName: toUpperText(details.motherName),
      SpouseName: married ? toUpperText(details.spouseName) : null,
      SpouseDOB: married ? asDate(details.spouseDateOfBirth) : null,
      SpouseImg: images.spousePhoto?.data ?? null,
      SpousePhotoMimeType: images.spousePhoto?.mimeType ?? null,
      ChildCount: childCount,
      IncludeParents: details.includesParents,
      FatherDOB: details.includesParents && fatherDob ? asDate(fatherDob) : null,
      FatherImg: images.fatherPhoto?.data ?? null,
      FatherPhotoMimeType: images.fatherPhoto?.mimeType ?? null,
      MotherDOB: details.includesParents && motherDob ? asDate(motherDob) : null,
      MotherImg: images.motherPhoto?.data ?? null,
      MotherPhotoMimeType: images.motherPhoto?.mimeType ?? null,
    };

    for (let index = 0; index < 5; index++) {
      const child = details.children[index];
      const image = images[`child${index + 1}Photo`];
      const fieldIndex = index + 1;
      data[`Child${fieldIndex}Name`] = child ? toUpperText(child.name) : null;
      data[`Child${fieldIndex}DOB`] = child ? asDate(child.dateOfBirth) : null;
      data[`Child${fieldIndex}Img`] = image?.data ?? null;
      data[`Child${fieldIndex}PhotoMimeType`] = image?.mimeType ?? null;
    }

    const textColumnLimits = {
      EmpID: ["Employee ID", 50],
      EmpName: ["Employee name", 200],
      Gender: ["Gender", 20],
      MobileNo: ["Mobile number", 10],
      AadharNo: ["Aadhaar number", 12],
      MaritalStatus: ["Marital status", 20],
      PrevESINo: ["Previous ESI number", 20],
      State: ["State", 100],
      Pincode: ["Pincode", 6],
      PhotographMimeType: ["Employee photograph type", 100],
      BankName: ["Bank name", 50],
      BankAccNum: ["Bank account number", 50],
      IFSCCode: ["IFSC code", 50],
      BranchName: ["Branch name", 50],
      FatherName: ["Father name", 200],
      MotherName: ["Mother name", 200],
      SpouseName: ["Spouse name", 200],
      SpousePhotoMimeType: ["Spouse photograph type", 100],
      FatherPhotoMimeType: ["Father photograph type", 100],
      MotherPhotoMimeType: ["Mother photograph type", 100],
      ...Object.fromEntries(Array.from({ length: 5 }, (_, index) => {
        const fieldIndex = index + 1;
        return [
          [`Child${fieldIndex}Name`, [`Child ${fieldIndex} name`, 200]],
          [`Child${fieldIndex}PhotoMimeType`, [`Child ${fieldIndex} photograph type`, 100]],
        ];
      }).flat()),
    };
    const oversizedColumn = Object.entries(textColumnLimits).find(([column, [, maxLength]]) =>
      typeof data[column] === "string" && data[column].length > maxLength);
    if (oversizedColumn) {
      return NextResponse.json(
        { error: `${oversizedColumn[1][0]} exceeds the ${oversizedColumn[1][1]} character limit.` },
        { status: 400 },
      );
    }

    attemptedData = data;
    await prisma.esiEmployee.create({ data });

    return NextResponse.json({ success: true, employeeId: data.EmpID });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json(
        { error: "Already registered with this employee ID." },
        { status: 409 },
      );
    }
    if (error instanceof Error && error.message.includes("String or binary data would be truncated") && attemptedData) {
      const fieldLengths = {};
      const imageSizes = {};
      for (const [field, value] of Object.entries(attemptedData)) {
        if (typeof value === "string") fieldLengths[field] = value.length;
        if (Buffer.isBuffer(value)) imageSizes[field] = value.length;
      }
      console.error("ESI insert value sizes:", { fieldLengths, imageSizes });
    }
    console.error("Failed to save ESI form:", error);
    return NextResponse.json({ error: "Unable to save the ESI form. Please try again." }, { status: 500 });
  }
}
