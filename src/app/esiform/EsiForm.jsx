"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";

const STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana",
  "Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur",
  "Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana",
  "Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry",
];
const GENDERS = ["Male", "Female", "Others"];
const MARITAL = ["Married", "Unmarried", "Widowed", "Divorced"];
const STEPS = ["Personal", "Family", "Parents", "Review"];
const UPPERCASE_TEXT_FIELDS = new Set([
  "empId",
  "empName",
  "address",
  "fatherName",
  "motherName",
  "spouseName",
  "bankName",
  "bankAccNum",
  "ifscCode",
  "branchName",
]);

const initial = {
  empId: "", empName: "", doj: "", dob: "", gender: "", mobile: "", aadhar: "", marital: "",
  bankName: "", bankAccNum: "", ifscCode: "", branchName: "",
  prevEsi: "", prevEsiNo: "", address: "", state: "", pincode: "", photo: null,
  fatherName: "", motherName: "", spouseName: "", spouseDob: "", spousePhoto: null,
  childCount: "0", children: Array.from({ length: 5 }, () => ({ name: "", dob: "", photo: null })),
  includeParents: "", fatherDob: "", fatherPhoto: null, motherDob: "", motherPhoto: null,
};

const MAX_IMAGE_SIZE = 100 * 1024;

async function compressImage(file) {
  if (file.type === "image/jpeg" && file.size < MAX_IMAGE_SIZE) return file;

  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image compression is unavailable in this browser.");

    const maxDimension = 1600;
    const initialScale = Math.min(1, maxDimension / Math.max(image.width, image.height));
    let width = Math.max(1, Math.round(image.width * initialScale));
    let height = Math.max(1, Math.round(image.height * initialScale));
    for (let resizeAttempt = 0; resizeAttempt < 10; resizeAttempt++) {
      canvas.width = width;
      canvas.height = height;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);

      for (const quality of [0.82, 0.65, 0.48, 0.35]) {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
        if (!blob) throw new Error("Could not compress an uploaded image.");
        if (blob.size < MAX_IMAGE_SIZE) {
          const filename = file.name.replace(/\.[^.]+$/, "") || "photo";
          return new File([blob], `${filename}.jpg`, { type: "image/jpeg" });
        }
      }

      width = Math.max(64, Math.floor(width * 0.75));
      height = Math.max(64, Math.floor(height * 0.75));
      if (width === 64 && height === 64) break;
    }

    throw new Error("An image could not be compressed below 100 KB. Choose a smaller image.");
  } finally {
    image.close();
  }
}

const css = `
.esi{--ink:#1b2b2a;--muted:#6b7d7b;--line:#d3dedb;--bg:#f1f5f4;--card:#fff;--brand:#0f766e;--brand-d:#0b5a54;--soft:#e8f3f1;--err:#c0392b;
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;font-size:13px;color:var(--ink);background:var(--bg);min-height:100vh;box-sizing:border-box;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%;text-size-adjust:100%;-webkit-tap-highlight-color:transparent}
.esi *{box-sizing:border-box}
.esi-wrap{max-width:480px;margin:0 auto;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:var(--bg)}
.esi-head{display:flex;align-items:stretch;background:#ffffff;color:#1b2b2a;border-bottom:1px solid #e1e9e7;position:-webkit-sticky;position:sticky;top:0;z-index:4;box-shadow:0 2px 8px rgba(20,50,48,.06)}
.esi-brand{position:relative;width:clamp(72px,8vw,100px);flex:none;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:10px 4px 8px;border-right:1px solid #e1e9e7}
.esi-brand-mark{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:#0284c7;font-size:clamp(36px,5vw,58px);font-weight:900;line-height:.9;letter-spacing:-.06em}
.esi-brand-name{color:#0284c7;font-size:8px;font-weight:700;line-height:1.15;text-align:center}
.esi-head-content{flex:1;min-width:0;padding:14px 18px 12px 8px}
.esi-title{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;margin-bottom:12px}
.esi-title h1{grid-column:2;margin:0;text-align:center;font-size:16px;font-weight:700}
.esi-title small{font-size:11px;color:#6b7d7b}
.esi-title small{grid-column:3;justify-self:end}
.esi-steps{display:flex}
.esi-step{flex:1;display:flex;flex-direction:column;align-items:center;position:relative}
.esi-step::before{content:"";position:absolute;top:11px;right:50%;width:100%;height:2px;background:#dfe7e5}
.esi-step:first-child::before{display:none}
.esi-step.done::before,.esi-step.on::before{background:#0f766e}
.dot{width:22px;height:22px;border-radius:50%;background:#e6ecea;color:#7a8b89;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;position:relative;z-index:1;border:2px solid transparent}
.esi-step.done .dot{background:#0f766e;color:#fff}
.esi-step.on .dot{background:#0f766e;color:#fff;box-shadow:0 0 0 3px rgba(15,118,110,.18)}
.esi-step span{margin-top:5px;font-size:10.5px;color:#7a8b89}
.esi-step.on span{color:#1b2b2a;font-weight:600}
.esi-body{flex:1;padding:14px 14px 96px}
.esi-card{background:var(--card);border-radius:16px;padding:16px 14px;margin-bottom:12px;border:1px solid var(--line);box-shadow:0 1px 3px rgba(20,50,48,.04)}
.esi-card h2{margin:0 0 14px;font-size:13.5px;font-weight:700;display:flex;align-items:center;gap:8px}
.esi-card h2::before{content:"";width:4px;height:14px;border-radius:2px;background:var(--brand)}
.esi-sub{font-size:12px;color:var(--muted);margin:0}
.f{margin-bottom:12px}
.f:last-child{margin-bottom:0}
.f label,.lbl{display:block;font-size:11.5px;font-weight:600;color:#43605d;margin-bottom:5px}
.telugu-label{font-size:9px}
.esi-card h2 .telugu-label{font-size:10px}
.esi-parents-question-te{display:block;font-size:9px;font-weight:500;line-height:1.4;white-space:nowrap}
.f input[type=text],.f input[type=tel],.f input[type=date],.f input[type=number],.f select,.f textarea{
  width:100%;font:inherit;font-size:13.5px;padding:0 12px;height:40px;border:1px solid var(--line);border-radius:10px;background:#f8fbfa;color:var(--ink);outline:none;transition:border .15s,box-shadow .15s,background .15s;appearance:none;-webkit-appearance:none}
.f input[type=text],.f textarea{text-transform:uppercase}
.f input::placeholder{color:#a3b2b0}
.form-notice-overlay{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(13,31,29,.28)}
.form-notice{position:relative;overflow:hidden;width:fit-content;max-width:calc(100vw - 40px);padding:18px 20px 24px;border:1px solid #f1b6b0;border-radius:14px;background:#fff8f7;color:#9f2d22;box-shadow:0 12px 40px rgba(0,0,0,.2);font-size:14px;font-weight:600;line-height:1.6;white-space:pre-line}
.form-submit-error{display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center}
.form-submit-error button{padding:8px 18px;border:0;border-radius:8px;background:#9f2d22;color:#fff;font:inherit;cursor:pointer}
.form-notice::after{position:absolute;right:0;bottom:0;left:0;height:4px;background:#d64b3f;content:"";transform:scaleX(0);transform-origin:left;animation:form-notice-progress 2s linear forwards}
@keyframes form-notice-progress{to{transform:scaleX(1)}}
.date-picker-trigger{cursor:pointer}
.date-picker-overlay{position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(13,31,29,.55)}
.date-picker-dialog{width:min(320px,100%);padding:12px;border:1px solid var(--line);border-radius:12px;background:#fff;box-shadow:0 12px 40px rgba(0,0,0,.25)}
.date-picker-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
.date-picker-header h3{margin:0;font-size:14px}
.date-picker-selects{display:flex;gap:6px}
.date-picker-month-button{padding:6px 8px;border:0;border-radius:7px;background:var(--soft);color:var(--brand-d);font:inherit;font-size:12px;font-weight:600;cursor:pointer}
.date-picker-year-button{padding:6px 8px;border:0;border-radius:7px;background:var(--soft);color:var(--brand-d);font:inherit;font-size:12px;font-weight:600;cursor:pointer}
.date-picker-years{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;max-height:240px;overflow-y:auto;padding:2px}
.date-picker-years button{height:32px;border:1px solid var(--line);border-radius:7px;background:#fff;color:var(--ink);font:inherit;font-size:12px;cursor:pointer}
.date-picker-years button:hover{background:var(--soft)}
.date-picker-years button[aria-pressed="true"]{border-color:var(--brand);background:var(--brand);color:#fff}
.date-picker-months{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.date-picker-months button{height:36px;border:1px solid var(--line);border-radius:7px;background:#fff;color:var(--ink);font:inherit;font-size:12px;cursor:pointer}
.date-picker-months button:hover{background:var(--soft)}
.date-picker-months button[aria-pressed="true"]{border-color:var(--brand);background:var(--brand);color:#fff}
.date-picker-weekdays,.date-picker-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center}
.date-picker-weekdays{margin-bottom:4px;color:var(--muted);font-size:11px}
.date-picker-days button{min-width:0;height:32px;padding:0;border:1px solid transparent;border-radius:7px;background:#fff;color:var(--ink);font:inherit;font-size:12px;cursor:pointer}
.date-picker-days button:hover{background:var(--soft)}
.date-picker-days button[aria-pressed="true"]{border-color:var(--brand);background:var(--brand);color:#fff}
.date-picker-actions{display:flex;justify-content:space-between;margin-top:8px}
.date-picker-actions button{padding:6px 8px;border:0;border-radius:7px;background:var(--soft);color:var(--brand-d);font:inherit;font-size:11px;cursor:pointer}
.f select::-ms-expand{display:none}
.f input[type=tel],.f input[type=text]{-webkit-appearance:none}
.f select{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7d7b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 12px center;padding-right:32px}
.f textarea{height:auto;min-height:68px;padding:10px 12px;resize:vertical}
.f input:focus,.f select:focus,.f textarea:focus{border-color:var(--brand);box-shadow:0 0 0 3px rgba(15,118,110,.12);background:#fff}
.f.bad input,.f.bad select,.f.bad textarea{border-color:var(--err);background:#fff8f7}
.err{color:var(--err);font-size:11px;margin-top:4px}
.row2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chips.nowrap{flex-wrap:nowrap;gap:3px}
.chips.nowrap .chip{flex:1;min-width:0}
.chips.nowrap .chip span{padding:8px 2px;font-size:10.5px;white-space:nowrap}
.chips.seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;background:var(--soft);padding:3px;border-radius:10px;gap:3px}
.chip{position:relative}
.chip input{position:absolute;opacity:0;pointer-events:none}
.chip span{display:block;text-align:center;padding:8px 13px;border:1px solid var(--line);border-radius:999px;font-size:12px;font-weight:600;background:#f8fbfa;color:#43605d;cursor:pointer;transition:all .15s}
.seg .chip span{border:0;border-radius:8px;background:transparent;padding:8px 6px}
.chip input:checked+span{background:var(--brand);border-color:var(--brand);color:#fff;box-shadow:0 1px 3px rgba(15,118,110,.3)}
.chip input:focus-visible+span{outline:2px solid rgba(15,118,110,.45);outline-offset:1px}
.photo{display:flex;align-items:center;gap:12px;padding:10px;border:1px dashed #a9cbc6;border-radius:12px;background:#f6fbfa;cursor:pointer}
.photo input{display:none}
.photo-box{width:48px;height:48px;border-radius:50%;background:var(--soft);display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none;color:var(--brand)}
.photo-box img{width:100%;height:100%;object-fit:cover}
.photo-txt{min-width:0}
.photo-txt b{display:block;font-size:12.5px;color:var(--brand-d)}
.photo-txt small{display:block;font-size:11px;color:var(--muted);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.photo-upload{display:flex;align-items:center;gap:10px;min-height:40px}
.photo-browse{position:relative;display:inline-flex;align-items:center;justify-content:center;padding:8px 14px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--brand-d);font:inherit;font-size:12px;font-weight:600;cursor:pointer}
.photo-browse input{position:absolute;width:1px;height:1px;opacity:0}
.photo-thumb{width:56px;height:56px;padding:0;border:1px solid var(--line);border-radius:8px;background:#fff;overflow:hidden;cursor:zoom-in}
.photo-thumb img{display:block;width:100%;height:100%;object-fit:cover}
.esi-spouse-card .photo-upload,.esi-children-card .photo-upload{position:relative;min-height:56px}
.esi-spouse-card .photo-upload .photo-thumb,.esi-children-card .photo-upload .photo-thumb{position:absolute;top:50%;left:50%;margin:0;transform:translate(-50%,-50%)}
.esi-spouse-card .photo-filename,.esi-children-card .photo-filename{display:none}
.review-photo-thumb{width:36px;height:36px;flex:none}
.photo-filename{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:11px}
.photo-browse:focus-within,.photo-thumb:focus-visible,.photo-preview-close:focus-visible{outline:2px solid rgba(15,118,110,.5);outline-offset:2px}
.photo-preview-overlay{position:fixed;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(13,31,29,.78)}
.photo-preview-dialog{position:relative;max-width:min(900px,100%);max-height:100%;padding:12px;border-radius:14px;background:#fff;box-shadow:0 12px 40px rgba(0,0,0,.3)}
.photo-preview-dialog img{display:block;max-width:min(850px,85vw);max-height:80vh;object-fit:contain}
.photo-preview-close{position:absolute;top:16px;right:16px;width:36px;height:36px;border:0;border-radius:50%;background:#fff;color:var(--ink);font-size:24px;line-height:1;cursor:pointer;box-shadow:0 1px 6px rgba(0,0,0,.2)}
.f.bad .photo{border-color:var(--err)}
.child{border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:10px;background:#fafcfc}
.child:last-child{margin-bottom:0}
.child h3{margin:0 0 10px;font-size:12px;font-weight:700;color:var(--brand-d)}
.child-nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}
.child-nav span{font-size:12px;font-weight:600;color:var(--muted)}
.child-nav .btn{flex:0 0 auto;min-width:0;height:32px;padding:0 12px;font-size:12px;border-radius:8px}
.btn.child-nav-ok{background:#1d4ed8;color:#fff;box-shadow:0 2px 8px rgba(29,78,216,.25)}
.btn.child-nav-err{background:#1d4ed8;color:#fff;cursor:not-allowed;opacity:.6;box-shadow:0 2px 8px rgba(29,78,216,.15)}
.btn.child-nav-err:active{transform:none}
.child-nav-err-ic{font-size:13px;line-height:1;vertical-align:middle}
.review-family-person,.review-children-title,.review-children-table-wrap{grid-column:1/-1}
.review-parent-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:center;gap:12px}
.review-parent-row .sum-photo{justify-content:flex-start;gap:8px}
.review-parent-row .sum-photo img{width:32px;height:32px}
.review-children-title{margin:10px 0 0;font-size:13px;color:var(--brand-d)}
.review-children-table-wrap{width:100%;overflow-x:auto}
.review-children-scroll{max-height:120px;overflow-y:auto}
.review-children-scroll .review-children-table thead{position:sticky;top:0;z-index:1}
.review-children-table{width:100%;border-collapse:collapse;text-align:left;font-size:12.5px}
.review-children-table th,.review-children-table td{padding:4px 10px;border-bottom:1px solid var(--line);vertical-align:middle}
.review-children-table th{background:#f6f9f8;color:#43605d;font-size:11.5px;font-weight:700}
.review-children-table .sum-photo{justify-content:flex-start;gap:8px;padding:0}
.review-children-table .sum-photo img{width:32px;height:32px}
.review-children-table .sum-photo span{font-size:10px}
.review-no-photo{color:var(--muted)}
@media (max-width:767px){
  .review-children-scroll{overflow-y:scroll;scrollbar-width:thin;scrollbar-color:#7f9b97 #e8efed;-webkit-overflow-scrolling:touch}
  .review-children-scroll::-webkit-scrollbar{width:6px}
  .review-children-scroll::-webkit-scrollbar-track{background:#e8efed;border-radius:6px}
  .review-children-scroll::-webkit-scrollbar-thumb{background:#7f9b97;border-radius:6px}
}
.bar{position:fixed;left:0;right:0;bottom:0;background:#ffffff;background:rgba(255,255,255,.95);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-top:1px solid var(--line);padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));z-index:5}
.bar-in{max-width:480px;margin:0 auto;display:flex;gap:8px}
.btn{-webkit-appearance:none;appearance:none;flex:1;-webkit-box-flex:1;font:inherit;font-size:14px;font-weight:600;height:44px;border-radius:12px;border:0;cursor:pointer;transition:background .15s,transform .1s}
.btn:active{transform:scale(.98)}
.btn.pri{background:var(--brand);color:#fff;box-shadow:0 3px 10px rgba(15,118,110,.28)}
.btn.sec{background:var(--soft);color:var(--brand-d);flex:.5}
.btn:disabled{background:#cbd8d6;color:#fff;box-shadow:none;cursor:not-allowed}
.btn:focus-visible{outline:2px solid rgba(15,118,110,.5);outline-offset:2px}
.sum{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid #eef3f2;font-size:12.5px}
.sum:last-child{border-bottom:0}
.sum b{font-weight:500;color:var(--muted);flex:none}
.sum span{text-align:right;word-break:break-word;font-weight:600}
.sum-photo{display:flex;align-items:center;justify-content:space-between;padding:7px 0;font-size:12.5px;color:var(--muted)}
.sum-photo img{width:36px;height:36px;border-radius:50%;object-fit:cover}
.decl{display:flex;gap:10px;align-items:flex-start;cursor:pointer;font-size:12.5px;line-height:1.5}
.decl input{-webkit-appearance:checkbox;appearance:auto;width:18px;height:18px;margin:1px 0 0;accent-color:var(--brand);flex:none}
.esi-success{display:flex;flex-direction:column;min-height:100vh;min-height:100dvh;background:#fff}
.esi-success-nav{position:relative;display:flex;align-items:center;justify-content:center;min-height:60px;padding:12px 24px;background:#0a1f44;color:#fff}
.esi-success-brand{position:absolute;left:24px;color:#38bdf8;font-size:18px;font-weight:800;letter-spacing:.5px}
.esi-success-title{font-family:"Trebuchet MS",Arial,sans-serif;font-size:clamp(14px,4vw,17px);font-weight:700;letter-spacing:1px;text-align:center}
.esi-success .esi-wrap{display:flex;flex:1;align-items:center;justify-content:center;width:100%;max-width:none;min-height:0;background:#fff}
.ok{text-align:center;padding:80px 24px}
.esi-success .ok{width:100%;padding:32px 16px}
.esi-success .ok-image{display:block;max-width:70vw;height:auto;object-fit:contain;margin:0 auto 28px}
.ok h2,.ok p{margin:0;white-space:nowrap;line-height:1.5}
.ok h2{font-size:clamp(10px,3.4vw,17px)}
.ok p{color:var(--muted);font-size:clamp(8px,2.8vw,15px)}
.esi-photo-card{display:none}
@media (min-width:768px){
  .esi-wrap{max-width:1200px}
  .esi-body{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:16px}
  .esi-children-card{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px}
  .esi-children-card h2,.esi-children-card>.child{grid-column:1/-1}
  .esi-children-card>.child{display:grid;grid-template-columns:minmax(0,1fr) minmax(150px,.7fr) minmax(0,1fr);gap:0 12px}
  .esi-children-card>.child h3{grid-column:1/-1}
  .esi-children-card>.child .f{min-width:0}
  .esi-parents-card{display:grid;grid-template-columns:minmax(0,1fr);gap:0}
  .esi-parents-card>h2,.esi-parents-card>.f,.esi-parents-card>.child{grid-column:1/-1}
  .esi-parents-card>.child{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px}
  .esi-parents-card>.child h3{grid-column:1/-1}
  .esi-parents-card>.child .f{min-width:0}
}
@media (min-width:1024px){
  .esi-wrap{max-width:1200px}
  .esi-head-content{padding:20px 28px 16px 12px}
  .esi-title h1{font-size:20px}
  .esi-body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:16px;padding:24px 28px 110px}
  .esi-body.esi-body-wide{grid-template-columns:minmax(0,1fr)}
  .esi-body.esi-body-review{grid-template-columns:repeat(2,minmax(0,1fr))}
  .esi-card{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:0 16px;padding:20px;margin-bottom:0}
  .esi-card h2,.esi-card>.row2{grid-column:1/-1}
  .esi-card>.f,.child .f{min-width:0}
  .esi-review-personal>.sum,.esi-review-personal>.sum-photo{grid-column:1/-1}
  .esi-review-side{display:flex;flex-direction:column;gap:16px;min-width:0}
  .esi-review-side>.esi-review-family,.esi-review-side>.esi-review-parents{display:block}
  .esi-review-declaration{grid-column:1/-1}
  .esi-review-declaration .decl{white-space:nowrap}
  .child{display:grid;grid-template-columns:minmax(0,1fr) minmax(150px,.7fr) minmax(0,1fr);gap:0 12px}
  .child h3{grid-column:1/-1}
  .esi-body-personal{grid-template-columns:repeat(2,minmax(0,1fr))}
  .esi-personal-card,.esi-address-card{grid-column:1/-1}
  .esi-bank-card{grid-column:1/-1;grid-template-columns:repeat(4,minmax(0,1fr))}
  .esi-bank-card .f input[type=text]{height:36px;padding:0 10px;font-size:12px}
  .esi-family-card,.esi-spouse-card{grid-column:1/-1}
  .esi-spouse-card{grid-template-columns:repeat(3,minmax(0,1fr))}
  .esi-spouse-card h2{grid-column:1/-1}
  .esi-spouse-card .photo-upload{min-height:40px}
  .esi-children-card{grid-column:1/-1}
  .esi-children-card>.child{grid-column:1/-1}
  .esi-personal-card{grid-template-columns:repeat(3,minmax(0,1fr))}
  .esi-address-card{grid-template-columns:repeat(3,minmax(0,1fr))}
  .esi-personal-card .row2{display:contents}
  .esi-previous-card{width:100%;grid-template-columns:repeat(2,minmax(0,1fr))}
  .esi-photo-card{display:grid}
  .esi-photo-card .photo-upload{align-items:center}
  .esi-address-card .esi-photo-mobile{display:none}
  .esi-address-card textarea{height:40px;min-height:40px;resize:none}
  .esi-previous-card input:disabled{background:#eef3f2;color:#8b9b99;cursor:not-allowed}
}
`;

const Camera = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" />
  </svg>
);

function Field({ label, error, children, className = "" }) {
  return (
    <div className={"f" + (error ? " bad" : "") + (className ? ` ${className}` : "")}>
      {label && <label>{label}</label>}
      {children}
      {error && <div className="err">{error}</div>}
    </div>
  );
}

function toGbDate(value) {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

function isValidDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) return false;
  return true;
}

function DateInput({ value, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [pickerView, setPickerView] = useState("days");
  const [visibleDate, setVisibleDate] = useState(() => new Date());
  const selectedYearRef = useRef(null);
  const selectedDate = value && isValidDate(value)
    ? new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10)))
    : null;
  const year = visibleDate.getFullYear();
  const month = visibleDate.getMonth();
  const monthLabel = visibleDate.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const leadingDays = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarDays = Array.from({ length: 42 }, (_, index) => {
    const day = index - leadingDays + 1;
    return day > 0 && day <= daysInMonth ? day : null;
  });
  const years = Array.from({ length: 2101 - 1900 }, (_, index) => 1900 + index);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  useEffect(() => {
    if (pickerView === "years") selectedYearRef.current?.scrollIntoView({ block: "center" });
  }, [pickerView]);

  const openDatePicker = () => {
    const dateToShow = selectedDate || new Date();
    setVisibleDate(new Date(dateToShow.getFullYear(), dateToShow.getMonth(), 1));
    setPickerView("days");
    setIsOpen(true);
  };
  const selectDate = (day) => {
    onChange(`${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
    setIsOpen(false);
  };

  return (
    <>
      <input
        className="date-picker-trigger"
        type="text"
        placeholder="DD/MM/YYYY"
        value={toGbDate(value)}
        readOnly
        aria-haspopup="dialog"
        onClick={openDatePicker}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openDatePicker();
          }
        }}
      />
      {isOpen && (
        <div
          className="date-picker-overlay"
          role="presentation"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="date-picker-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Choose a date"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="date-picker-header">
              <h3>{pickerView === "years" ? "Select year" : pickerView === "months" ? "Select month" : monthLabel}</h3>
              <div className="date-picker-selects">
                {pickerView === "days" && (
                  <button
                    type="button"
                    className="date-picker-month-button"
                    aria-label={`Select month, currently ${monthLabel}`}
                    onClick={() => setPickerView("months")}
                  >
                    {new Date(2000, month, 1).toLocaleDateString("en-GB", { month: "long" })} ▾
                  </button>
                )}
                {pickerView !== "years" && (
                  <button
                    type="button"
                    className="date-picker-year-button"
                    aria-label={`Select year, currently ${year}`}
                    onClick={() => setPickerView("years")}
                  >
                    {year} ▾
                  </button>
                )}
              </div>
            </div>
            {pickerView === "years" ? (
              <div className="date-picker-years" role="group" aria-label="Select year">
                {years.map((optionYear) => (
                  <button
                    key={optionYear}
                    ref={optionYear === year ? selectedYearRef : null}
                    type="button"
                    aria-pressed={optionYear === year}
                    onClick={() => {
                      setVisibleDate(new Date(optionYear, month, 1));
                      setPickerView("months");
                    }}
                  >
                    {optionYear}
                  </button>
                ))}
              </div>
            ) : pickerView === "months" ? (
              <div className="date-picker-months" role="group" aria-label="Select month">
                {Array.from({ length: 12 }, (_, optionMonth) => (
                  <button
                    key={optionMonth}
                    type="button"
                    aria-pressed={optionMonth === month}
                    onClick={() => {
                      setVisibleDate(new Date(year, optionMonth, 1));
                      setPickerView("days");
                    }}
                  >
                    {new Date(2000, optionMonth, 1).toLocaleDateString("en-GB", { month: "short" })}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="date-picker-weekdays" aria-hidden="true">
                  {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => <span key={day}>{day}</span>)}
                </div>
                <div className="date-picker-days">
                  {calendarDays.map((day, index) => day === null
                    ? <span key={`empty-${index}`} />
                    : (
                      <button
                        key={day}
                        type="button"
                        aria-label={`${day} ${monthLabel}`}
                        aria-pressed={selectedDate?.getFullYear() === year &&
                          selectedDate?.getMonth() === month &&
                          selectedDate?.getDate() === day}
                        onClick={() => selectDate(day)}
                      >
                        {day}
                      </button>
                    ))}
                </div>
              </>
            )}
            <div className="date-picker-actions">
              <button type="button" onClick={() => { onChange(""); setIsOpen(false); }}>Clear</button>
              <button type="button" onClick={() => setIsOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function displayDate(value) {
  return toGbDate(value) || value;
}

function useObjectUrl(file) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) return undefined;

    const objectUrl = URL.createObjectURL(file);
    const frame = requestAnimationFrame(() => setPreview({ file, url: objectUrl }));
    return () => {
      cancelAnimationFrame(frame);
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  return preview?.file === file ? preview.url : null;
}

function Photo({ label, file, onChange, error, className, zoomable = false, browsePreview = false }) {
  const url = useObjectUrl(file);
  const [previewOpen, setPreviewOpen] = useState(false);
  useEffect(() => {
    if (!previewOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setPreviewOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [previewOpen]);
  const fileInput = (
    <input type="file" accept="image/*" onChange={(e) => onChange(e.target.files[0] || null)} />
  );
  return (
    <>
      <Field label={label} error={error} className={className}>
        {browsePreview ? (
          <div className="photo-upload">
            <label className="photo-browse">Browse{fileInput}</label>
            {url && (
              <button type="button" className="photo-thumb" aria-label={`View enlarged ${label || "photo"}`} onClick={() => setPreviewOpen(true)}>
                <img src={url} alt="" />
              </button>
            )}
            {file && <span className="photo-filename">{file.name}</span>}
          </div>
        ) : (
          <label className="photo">
            <div className="photo-box">{url ? <img src={url} alt="" /> : <Camera />}</div>
            <div className="photo-txt">
              <b>{file ? "Change photo" : "Tap to upload"}</b>
              <small>{file ? file.name : "JPG or PNG"}</small>
            </div>
            {fileInput}
          </label>
        )}
      </Field>
      {zoomable && previewOpen && url && (
        <div className="photo-preview-overlay" role="presentation" onClick={() => setPreviewOpen(false)}>
          <div
            className="photo-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={`Enlarged ${label || "photo"}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="photo-preview-close" aria-label="Close enlarged photo" onClick={() => setPreviewOpen(false)}>
              ×
            </button>
            <img src={url} alt="Enlarged employee photograph" />
          </div>
        </div>
      )}
    </>
  );
}

function Chips({ name, options, value, onChange, seg, nowrap }) {
  return (
    <div className={"chips" + (seg ? " seg" : "") + (nowrap ? " nowrap" : "")}>
      {options.map((o) => (
        <label className="chip" key={o}>
          <input type="radio" name={name} checked={value === o} onChange={() => onChange(o)} />
          <span>{o}</span>
        </label>
      ))}
    </div>
  );
}

function Summary({ rows }) {
  return rows.filter((r) => r[1]).map(([k, v]) => (
    <div className="sum" key={k}><b>{k}</b><span>{v}</span></div>
  ));
}

function PhotoRow({ label, file }) {
  const url = useObjectUrl(file);
  const [previewOpen, setPreviewOpen] = useState(false);
  useEffect(() => {
    if (!previewOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setPreviewOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [previewOpen]);
  if (!url) return null;
  return (
    <>
      <div className="sum-photo">
        {label && <span>{label}</span>}
        <button
          type="button"
          className="photo-thumb review-photo-thumb"
          aria-label={`View enlarged ${label || "photo"}`}
          onClick={() => setPreviewOpen(true)}
        >
          <img src={url} alt={label || "Uploaded photo"} />
        </button>
      </div>
      {previewOpen && createPortal(
        <div className="photo-preview-overlay" role="presentation" onClick={() => setPreviewOpen(false)}>
          <div
            className="photo-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={`Enlarged ${label || "photo"}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="photo-preview-close" aria-label="Close enlarged photo" onClick={() => setPreviewOpen(false)}>
              ×
            </button>
            <img src={url} alt={label || "Enlarged uploaded photo"} />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export default function EmployeeESIForm() {
  const [step, setStep] = useState(0);
  const [childIndex, setChildIndex] = useState(0);
  const [d, setD] = useState(initial);
  const [errors, setErrors] = useState({});
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [duplicateError, setDuplicateError] = useState("");
  const [familyNotice, setFamilyNotice] = useState("");

  useEffect(() => {
    if (!familyNotice) return undefined;
    const timeout = window.setTimeout(() => setFamilyNotice(""), 1000);
    return () => window.clearTimeout(timeout);
  }, [familyNotice]);

  const set = (k, v) => {
    const nextValue = UPPERCASE_TEXT_FIELDS.has(k) && typeof v === "string"
      ? v.toUpperCase()
      : v;
    setD((p) => ({ ...p, [k]: nextValue }));
    setErrors((p) => ({ ...p, [k]: undefined }));
  };
  const setChild = (i, k, v) => {
    const nextValue = k === "name" && typeof v === "string" ? v.toUpperCase() : v;
    setD((p) => ({ ...p, children: p.children.map((c, j) => (j === i ? { ...c, [k]: nextValue } : c)) }));
    setErrors((p) => ({ ...p, [`c${i}${k}`]: undefined }));
  };

  const count = Number(d.childCount);
  const married = d.marital === "Married";
  const showChildren = d.marital.trim().toLowerCase() !== "unmarried";

  const validate = () => {
    const e = {};
    const req = (k, msg = "Required") => { if (!String(d[k] ?? "").trim()) e[k] = msg; };
    const dateReq = (k) => {
      req(k);
      if (d[k] && !isValidDate(d[k])) e[k] = "Enter a valid date as DD/MM/YYYY";
    };
    if (step === 0) {
      req("empId"); req("empName"); dateReq("doj"); dateReq("dob"); req("gender", "Select gender");
      if (d.empId.trim().length !== 6) e.empId = "Employee ID must be exactly 6 characters";
      req("marital", "Select marital status"); req("address"); req("state", "Select state");
      if (!/^[6-9]\d{9}$/.test(d.mobile)) e.mobile = "Enter a valid 10-digit mobile number";
      if (!/^\d{12}$/.test(d.aadhar)) e.aadhar = "Aadhar must be 12 digits";
      if (!/^\d{6}$/.test(d.pincode)) e.pincode = "Pincode must be 6 digits";
      if (!d.prevEsi) e.prevEsi = "Choose yes or no";
      if (d.prevEsi === "Yes" && !d.prevEsiNo.trim()) e.prevEsiNo = "Enter previous ESI number";
      if (!d.photo) e.photo = "Upload your photograph";
    }
    if (step === 1) {
      req("fatherName"); req("motherName");
      if (married) {
        req("spouseName"); dateReq("spouseDob");
        if (!d.spousePhoto) e.spousePhoto = "Upload spouse photograph";
      }
      if (showChildren) {
        for (let i = 0; i < count; i++) {
          if (!d.children[i].name.trim()) e[`c${i}name`] = "Required";
          if (!d.children[i].dob) e[`c${i}dob`] = "Required";
          else if (!isValidDate(d.children[i].dob)) e[`c${i}dob`] = "Enter a valid date as DD/MM/YYYY";
          if (!d.children[i].photo) e[`c${i}photo`] = "Upload photograph";
        }
      }
    }
    if (step === 2) {
      if (!d.includeParents) e.includeParents = "Choose yes or no";
      if (d.includeParents === "Yes") {
        const fatherStarted = Boolean(d.fatherDob || d.fatherPhoto);
        const motherStarted = Boolean(d.motherDob || d.motherPhoto);
        if (!fatherStarted && !motherStarted) {
          e.includeParents = "Select at least one parent";
        }
        if (fatherStarted) {
          dateReq("fatherDob");
          if (!d.fatherPhoto) e.fatherPhoto = "Upload father's photo";
        }
        if (motherStarted) {
          dateReq("motherDob");
          if (!d.motherPhoto) e.motherPhoto = "Upload mother's photo";
        }
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (!validate()) {
      if (step === 1) {
        const unenteredDetails = [];
        if (showChildren) {
          for (let i = 0; i < count; i++) {
            const child = d.children[i];
            if (!child.name.trim() && !child.dob && !child.photo) {
              unenteredDetails.push(`Child ${i + 1} details not entered`);
            }
          }
        }
        if (unenteredDetails.length) setFamilyNotice(unenteredDetails.join("\n"));
      }
      return;
    }
    setStep((s) => s + 1);
    window.scrollTo?.({ top: 0 });
  };
  const back = () => { setStep((s) => s - 1); window.scrollTo?.({ top: 0 }); };
  const submit = async () => {
    if (!agree || submitting) return;
    setSubmitting(true);
    setSubmitError("");
    setDuplicateError("");

    try {
      const photoEntries = [
        ["photo", d.photo],
        ...(married ? [["spousePhoto", d.spousePhoto]] : []),
        ...(showChildren ? d.children.slice(0, count).map((child, index) => [`child${index + 1}Photo`, child.photo]) : []),
        ...(d.includeParents === "Yes" && d.fatherDob && d.fatherPhoto ? [["fatherPhoto", d.fatherPhoto]] : []),
        ...(d.includeParents === "Yes" && d.motherDob && d.motherPhoto ? [["motherPhoto", d.motherPhoto]] : []),
      ];
      const compressedPhotos = await Promise.all(
        photoEntries.map(async ([name, file]) => {
          if (!file) throw new Error(`Please upload the ${name} image before submitting.`);
          return [name, await compressImage(file)];
        }),
      );

      const compressedByName = Object.fromEntries(compressedPhotos);
      setD((current) => ({
        ...current,
        photo: compressedByName.photo,
        spousePhoto: married ? compressedByName.spousePhoto : current.spousePhoto,
        children: current.children.map((child, index) => (
          showChildren && index < count ? { ...child, photo: compressedByName[`child${index + 1}Photo`] } : child
        )),
        fatherPhoto: d.includeParents === "Yes" && compressedByName.fatherPhoto ? compressedByName.fatherPhoto : current.fatherPhoto,
        motherPhoto: d.includeParents === "Yes" && compressedByName.motherPhoto ? compressedByName.motherPhoto : current.motherPhoto,
      }));

      const formData = new FormData();
      formData.append("details", JSON.stringify({
        employeeId: d.empId,
        employeeName: d.empName,
        dateOfJoining: d.doj,
        dateOfBirth: d.dob,
        gender: d.gender,
        mobileNumber: d.mobile,
        aadharNumber: d.aadhar,
        maritalStatus: d.marital,
        hasPreviousEsi: d.prevEsi === "Yes",
        previousEsiNumber: d.prevEsiNo,
        address: d.address,
        state: d.state,
        pincode: d.pincode,
        bankName: d.bankName,
        bankAccNum: d.bankAccNum,
        ifscCode: d.ifscCode,
        branchName: d.branchName,
        fatherName: d.fatherName,
        motherName: d.motherName,
        spouseName: d.spouseName,
        spouseDateOfBirth: d.spouseDob,
        childCount: showChildren ? count : 0,
        children: (showChildren ? d.children.slice(0, count) : []).map((child) => ({
          name: child.name,
          dateOfBirth: child.dob,
        })),
        includesParents: d.includeParents === "Yes",
        fatherDateOfBirth: d.includeParents === "Yes" ? d.fatherDob : null,
        motherDateOfBirth: d.includeParents === "Yes" ? d.motherDob : null,
      }));
      compressedPhotos.forEach(([name, file]) => formData.append(name, file));

      const response = await fetch("/api/esiform", { method: "POST", body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save the ESI form. Please try again.");
      setDone(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save the ESI form. Please try again.";
      if (message.startsWith("Already registered with this ")) {
        setDuplicateError(message);
      } else {
        setSubmitError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };
  const num = (k, max) => (e) => set(k, e.target.value.replace(/\D/g, "").slice(0, max));

  if (done) {
    return (
      <div className="esi esi-success"><style>{css}</style>
        <nav className="esi-success-nav" aria-label="Company">
          <span className="esi-success-brand">GTI</span>
          <span className="esi-success-title">GREENTECH INDUSTRIES</span>
        </nav>
        <div className="esi-wrap"><div className="ok">
          <Image className="ok-image" src="/images/submit.png" alt="Form submitted successfully" width={280} height={280} priority unoptimized style={{ width: "280px", maxWidth: "70vw", height: "auto" }} />
          <h2>Your details have been submitted successfully</h2>
          <p>మీ వివరాలు విజయవంతంగా సమర్పించబడ్డాయి.</p>
        </div></div>
      </div>
    );
  }

  return (
    <div className="esi">
      <style>{css}</style>
      <div className="esi-wrap">
        <header className="esi-head">
          <div className="esi-brand">
            <span className="esi-brand-mark">GTI</span>
            <span className="esi-brand-name">GREENTECH<br />INDUSTRIES</span>
          </div>
          <div className="esi-head-content">
            <div className="esi-title"><h1>ESI employee details</h1><small>Step {step + 1} of {STEPS.length}</small></div>
            <div className="esi-steps">
              {STEPS.map((s, i) => (
                <div key={s} className={"esi-step" + (i < step ? " done" : i === step ? " on" : "")}>
                  <div className="dot">{i < step ? "✓" : i + 1}</div><span>{s}</span>
                </div>
              ))}
            </div>
          </div>
        </header>

        {familyNotice && (
          <div className="form-notice-overlay">
            <div className="form-notice" role="alert" aria-live="assertive">
              {familyNotice}
            </div>
          </div>
        )}

        <main className={"esi-body" + (step === 0 ? " esi-body-personal" : "") + (step === 2 ? " esi-body-wide" : "") + (step === 3 ? " esi-body-review" : "")}>
          {step === 0 && (
            <>
              <section className="esi-card esi-personal-card">
                <h2>Personal details</h2>
                <Field label={<>Employee ID <span className="telugu-label">(ఉద్యోగి గుర్తింపు సంఖ్య)</span></>} error={errors.empId}>
                  <input type="text" maxLength={6} value={d.empId} onChange={(e) => set("empId", e.target.value)} />
                </Field>
                <Field label={<>Employee Full Name <span className="telugu-label">(పూర్తి పేరు)</span></>} error={errors.empName}>
                  <input type="text" maxLength={200} value={d.empName} onChange={(e) => set("empName", e.target.value)} />
                </Field>
                <div className="row2">
                  <Field label={<>Date of birth <span className="telugu-label">(పుట్టిన తేదీ)</span></>} error={errors.dob}>
                    <DateInput value={d.dob} onChange={(v) => set("dob", v)} />
                  </Field>
                  <Field label={<>Date of joining <span className="telugu-label">(చేరిన తేదీ)</span></>} error={errors.doj}>
                    <DateInput value={d.doj} onChange={(v) => set("doj", v)} />
                  </Field>
                </div>
                <Field label={<>Gender <span className="telugu-label">(లింగం)</span></>} error={errors.gender}>
                  <Chips seg name="gender" options={GENDERS} value={d.gender} onChange={(v) => set("gender", v)} />
                </Field>
                <Field label={<>Mobile number <span className="telugu-label">(మొబైల్ నంబర్)</span></>} error={errors.mobile}>
                  <input type="tel" inputMode="numeric" placeholder="10-digit number" value={d.mobile} onChange={num("mobile", 10)} />
                </Field>
                <Field label={<>Aadhar number <span className="telugu-label">(ఆధార్ సంఖ్య)</span></>} error={errors.aadhar}>
                  <input type="tel" inputMode="numeric" maxLength={12} placeholder="12-digit number" value={d.aadhar} onChange={num("aadhar", 12)} />
                </Field>
                <Field label={<>Marital status <span className="telugu-label">(వైవాహిక స్థితి)</span></>} error={errors.marital}>
                  <Chips name="marital" options={MARITAL} value={d.marital} onChange={(v) => set("marital", v)} nowrap />
                </Field>
              </section>

              <section className="esi-card esi-bank-card">
                <h2>Bank Details</h2>
                <Field label="Bank name">
                  <input type="text" maxLength={50} value={d.bankName} onChange={(e) => set("bankName", e.target.value)} />
                </Field>
                <Field label="Bank account number">
                  <input type="text" maxLength={50} value={d.bankAccNum} onChange={(e) => set("bankAccNum", e.target.value)} />
                </Field>
                <Field label="IFSC code">
                  <input type="text" maxLength={50} value={d.ifscCode} onChange={(e) => set("ifscCode", e.target.value)} />
                </Field>
                <Field label="Branch name">
                  <input type="text" maxLength={50} value={d.branchName} onChange={(e) => set("branchName", e.target.value)} />
                </Field>
              </section>

              <section className="esi-card esi-previous-card">
                <h2>Previous ESI Details <span className="telugu-label">(ESI వివరాలు)</span></h2>
                <Field label="Do you have a previous ESI number?" error={errors.prevEsi}>
                  <Chips
                    seg
                    name="prevEsi"
                    options={["Yes", "No"]}
                    value={d.prevEsi}
                    onChange={(v) => {
                      set("prevEsi", v);
                      setErrors((current) => ({ ...current, prevEsiNo: undefined }));
                      if (v === "No") set("prevEsiNo", "");
                    }}
                  />
                </Field>
                <Field label="Previous ESI number" error={errors.prevEsiNo}>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={d.prevEsiNo}
                    onChange={num("prevEsiNo", 20)}
                    disabled={d.prevEsi !== "Yes"}
                    placeholder={d.prevEsi === "Yes" ? "Enter previous ESI number" : "Select Yes to enter a number"}
                  />
                </Field>
              </section>

              <section className="esi-card esi-photo-card">
                <h2>Employee photograph</h2>
                <Photo label="" file={d.photo} onChange={(f) => set("photo", f)} error={errors.photo} zoomable browsePreview />
              </section>

              <section className="esi-card esi-address-card">
                <h2>Address <span className="telugu-label">(చిరునామా)</span></h2>
                <Field label="State" error={errors.state}>
                  <select value={d.state} onChange={(e) => set("state", e.target.value)}>
                    <option value="">Select state</option>
                    {STATES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Pincode" error={errors.pincode}>
                  <input type ="tel" inputMode="numeric" value={d.pincode} onChange={num("pincode", 6)} />
                </Field>
                <Field label="Address" error={errors.address}>
                  <textarea value={d.address} onChange={(e) => set("address", e.target.value)} />
                </Field>
                <Photo label="Employee photograph" file={d.photo} onChange={(f) => set("photo", f)} error={errors.photo} className="esi-photo-mobile" zoomable browsePreview />
              </section>
            </>
          )}

          {step === 1 && (
            <>
              <section className="esi-card esi-family-card">
                <h2>Family details</h2>
                <Field label={<>Father name <span className="telugu-label">(తండ్రి పేరు)</span></>} error={errors.fatherName}>
                  <input type="text" maxLength={200} value={d.fatherName} onChange={(e) => set("fatherName", e.target.value)} />
                </Field>
                <Field label={<>Mother name <span className="telugu-label">(తల్లి పేరు)</span></>} error={errors.motherName}>
                  <input type="text" maxLength={200} value={d.motherName} onChange={(e) => set("motherName", e.target.value)} />
                </Field>
              </section>

              {married && (
                <section className="esi-card esi-spouse-card">
                  <h2>Spouse</h2>
                  <Field label={<>Spouse name <span className="telugu-label">(భర్త / భార్య పేరు)</span></>} error={errors.spouseName}>
                    <input type="text" maxLength={200} value={d.spouseName} onChange={(e) => set("spouseName", e.target.value)} />
                  </Field>
                  <Field label={<>Spouse date of birth <span className="telugu-label">(భర్త / భార్య పుట్టిన తేదీ)</span></>} error={errors.spouseDob}>
                    <DateInput value={d.spouseDob} onChange={(v) => set("spouseDob", v)} />
                  </Field>
                  <Photo label="Spouse photograph" file={d.spousePhoto} onChange={(f) => set("spousePhoto", f)} error={errors.spousePhoto} zoomable browsePreview />
                </section>
              )}

              {showChildren && (
                <section className="esi-card esi-children-card">
                  <h2>Children</h2>
                  <Field label="Number of children">
                    <select
                      value={d.childCount}
                      onChange={(e) => {
                        const nextCount = Number(e.target.value);
                        set("childCount", e.target.value);
                        setChildIndex((current) => Math.min(current, Math.max(0, nextCount - 1)));
                      }}
                    >
                      {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </Field>
                  {count > 1 && (
                    <div className="child-nav">
                      <button
                        type="button"
                        className={"btn" + (childIndex === 0 ? " child-nav-err" : " child-nav-ok")}
                        disabled={childIndex === 0}
                        onClick={() => setChildIndex((current) => current - 1)}
                      >
                        {childIndex === 0 ? (
                          <><span className="child-nav-err-ic" aria-hidden="true"></span> Previous child</>
                        ) : (
                          "Previous child"
                        )}
                      </button>
                      <span aria-live="polite">Child {childIndex + 1} of {count}</span>
                      <button
                        type="button"
                        className={"btn" + (childIndex === count - 1 ? " child-nav-err" : " child-nav-ok")}
                        disabled={childIndex === count - 1}
                        onClick={() => setChildIndex((current) => current + 1)}
                      >
                        {childIndex === count - 1 ? (
                          <>Next child <span className="child-nav-err-ic" aria-hidden="true"></span></>
                        ) : (
                          "Next child"
                        )}
                      </button>
                    </div>
                  )}
                  {count > 0 && (
                    <div className="child" key={childIndex}>
                      <h3>Child {childIndex + 1}</h3>
                      <Field label={`Child ${childIndex + 1} name`} error={errors[`c${childIndex}name`]}>
                        <input type="text" maxLength={200} value={d.children[childIndex].name} onChange={(e) => setChild(childIndex, "name", e.target.value)} />
                      </Field>
                      <Field label={`Child ${childIndex + 1} date of birth`} error={errors[`c${childIndex}dob`]}>
                        <DateInput value={d.children[childIndex].dob} onChange={(v) => setChild(childIndex, "dob", v)} />
                      </Field>
                      <Photo label={`Child ${childIndex + 1} photograph`} file={d.children[childIndex].photo} onChange={(f) => setChild(childIndex, "photo", f)} error={errors[`c${childIndex}photo`]} zoomable browsePreview />
                    </div>
                  )}
                </section>
              )}
            </>
          )}

          {step === 2 && (
            <section className="esi-card esi-parents-card">
              <h2>Parents</h2>
              <Field
                label={<>Do you want your parents included in the ESI details?<span className="esi-parents-question-te">( మీ తల్లిదండ్రులను ESI వివరాలలో చేర్చాలనుకుంటున్నారా?)</span></>}
                error={errors.includeParents}
              >
                <Chips seg name="parents" options={["Yes", "No"]} value={d.includeParents} onChange={(v) => set("includeParents", v)} />
              </Field>
              {d.includeParents === "Yes" && (
                <>
                  <div className="child esi-parent-row">
                    <h3>Father</h3>
                    <Field label="Father date of birth" error={errors.fatherDob}>
                      <DateInput value={d.fatherDob} onChange={(v) => set("fatherDob", v)} />
                    </Field>
                    <Photo label="Father image" file={d.fatherPhoto} onChange={(f) => set("fatherPhoto", f)} error={errors.fatherPhoto} zoomable browsePreview />
                  </div>
                  <div className="child esi-parent-row">
                    <h3>Mother</h3>
                    <Field label="Mother date of birth" error={errors.motherDob}>
                      <DateInput value={d.motherDob} onChange={(v) => set("motherDob", v)} />
                    </Field>
                    <Photo label="Mother image" file={d.motherPhoto} onChange={(f) => set("motherPhoto", f)} error={errors.motherPhoto} zoomable browsePreview />
                  </div>
                </>
              )}
            </section>
          )}

          {step === 3 && (
            <>
              <section className="esi-card esi-review-personal">
                <h2>Personal details</h2>
                <Summary rows={[
                  ["Employee ID", d.empId], ["Name", d.empName], ["Date of joining", displayDate(d.doj)],
                  ["Date of birth", displayDate(d.dob)],["Gender", d.gender], ["Mobile", d.mobile], 
                  ["Aadhar", d.aadhar], ["Marital status", d.marital],
                  ["Bank name", d.bankName], ["Bank account number", d.bankAccNum],
                  ["IFSC code", d.ifscCode], ["Branch name", d.branchName],
                  ["Previous ESI", d.prevEsi === "Yes" ? d.prevEsiNo : "No"], ["Address", d.address],
                  ["State", d.state], ["Pincode", d.pincode],
                ]} />
                <PhotoRow label="Photograph" file={d.photo} />
              </section>

              <div className="esi-review-side">
                <section className="esi-card esi-review-family">
                  <h2>Family details</h2>
                  <div className="review-family-person"><Summary rows={[["Father", d.fatherName]]} /></div>
                  <div className="review-family-person"><Summary rows={[["Mother", d.motherName]]} /></div>
                  {married && (
                    <div className="review-family-person review-children-table-wrap">
                    <table className="review-children-table">
                      <thead>
                        <tr><th>Spouse name</th><th>Date of birth</th><th>Image</th></tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>{d.spouseName || "Not entered"}</td>
                          <td>{displayDate(d.spouseDob) || "Not entered"}</td>
                          <td>{d.spousePhoto ? <PhotoRow label="Spouse" file={d.spousePhoto} /> : <span className="review-no-photo">Not uploaded</span>}</td>
                        </tr>
                      </tbody>
                    </table>
                    </div>
                  )}
                  {showChildren && (
                    <>
                      <h3 className="review-children-title">Children</h3>
                      <div className={"review-children-table-wrap" + (count > 2 ? " review-children-scroll" : "")}>
                        <table className="review-children-table">
                          <thead>
                            <tr><th>Child name</th><th>Date of birth</th><th>Image</th></tr>
                          </thead>
                          <tbody>
                            {d.children.slice(0, count).map((child, i) => (
                              <tr key={i}>
                                <td>{child.name || "Not entered"}</td>
                                <td>{displayDate(child.dob) || "Not entered"}</td>
                                <td>{child.photo ? <PhotoRow label={`Child ${i + 1}`} file={child.photo} /> : <span className="review-no-photo">Not uploaded</span>}</td>
                              </tr>
                            ))}
                            {count === 0 && <tr><td colSpan="3">No children added</td></tr>}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </section>

                <section className="esi-card esi-review-parents">
                  <h2>Parents in ESI</h2>
                  <Summary rows={[["Included", d.includeParents]]} />
                  {d.includeParents === "Yes" && (
                    <div className="review-children-table-wrap">
                      <table className="review-children-table">
                        <thead>
                          <tr><th>Parent</th><th>Date of birth</th><th>Image</th></tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>Father</td>
                            <td>{displayDate(d.fatherDob) || "Not entered"}</td>
                            <td>{d.fatherPhoto ? <PhotoRow label="" file={d.fatherPhoto} /> : <span className="review-no-photo">Not uploaded</span>}</td>
                          </tr>
                          <tr>
                            <td>Mother</td>
                            <td>{displayDate(d.motherDob) || "Not entered"}</td>
                            <td>{d.motherPhoto ? <PhotoRow label="" file={d.motherPhoto} /> : <span className="review-no-photo">Not uploaded</span>}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              <section className="esi-card esi-review-declaration">
                <label className="decl">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                  <span><b>Declaration:</b> I hereby confirm that the information provided is true to the best of my knowledge.</span>
                </label>
              </section>
            </>
          )}
        </main>

        {duplicateError && (
          <div className="form-notice-overlay" role="presentation" onClick={() => setDuplicateError("")}>
            <div className="form-notice form-submit-error" role="alertdialog" aria-modal="true" aria-live="assertive" onClick={(event) => event.stopPropagation()}>
              <span>{duplicateError}</span>
              <button type="button" onClick={() => setDuplicateError("")}>OK</button>
            </div>
          </div>
        )}

        {submitError && <p role="alert" className="err">{submitError}</p>}

        <div className="bar">
          <div className="bar-in">
            {step > 0 && <button className="btn sec" onClick={back}>Back</button>}
            {step < 3 ? (
              <button className="btn pri" onClick={next}>Next</button>
            ) : (
              <button className="btn pri" onClick={submit} disabled={!agree || submitting}>
                {submitting ? "Saving Details..." : "Submit"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
