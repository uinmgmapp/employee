import { lang } from './shared/i18n';

const en = {
  title: 'Employee portal', dashboard: 'Dashboard', work: 'My work', details: 'My details', leave: 'Leave', attendance: 'Attendance', supplies: 'Supplies', phone: 'My phone',
  save: 'Save', saved: 'Saved', close: 'Close', cancel: 'Cancel', remove: 'Remove', none: 'None', yes: 'Yes', no: 'No',
  name: 'Name', nameTh: 'Name (Thai)', nickname: 'Nickname', email: 'Email', phoneNo: 'Phone', empNo: 'Employee no.', unit: 'Unit', site: 'Home site',
  position: 'Position', supervisor: 'Supervisor', joined: 'Start date', empType: 'Employment type', probationEnd: 'Probation ends', contractEnd: 'Contract ends',
  permanent: 'Permanent', probation: 'Probation', contract: 'Contract', intern: 'Intern', temporary: 'Temporary',
  askChange: 'Ask HR to change', change: 'Change', newValue: 'New value', changeSent: 'Sent to HR. It changes once HR approves.',
  changeHelp: 'HR keeps your record. Your email, unit, position and supervisor are changed by HR; ask them directly.',
  yourRequests: 'Your change requests', pendingHr: 'Waiting for HR', approved: 'Approved', rejected: 'Not approved', cancelled: 'Cancelled', pending: 'Waiting',
  f_full_name: 'Name', f_full_name_th: 'Name (Thai)', f_nickname: 'Nickname', f_phone: 'Phone',
  balance: 'Leave left this year', allowance: 'of', used: 'used', waiting: 'waiting', request: 'Request leave', type: 'Type', from: 'From', to: 'To',
  part: 'Day', full: 'Full day', am: 'Morning', pm: 'Afternoon', reason: 'Reason', sent: 'Request sent to your supervisor.', days: 'days',
  history: 'Your requests', cancelReq: 'Cancel', teamLeave: 'Your team’s leave waiting for you', approve: 'Approve', reject: 'Reject', note: 'Note',
  last30: 'Last 30 days', clockIn: 'In', clockOut: 'Out', fieldOnly: 'You clock in and out in the field app on your phone.', voided: 'Voided', offline: 'Sent later',
  phoneHelp: 'The field app works on one activated phone. On a new phone, the field app asks for a 6-digit code. Get it here, then type it on the phone within 15 minutes.',
  getCode: 'Get activation code', yourCode: 'Your activation code', codeValid: 'Type this in the field app on your new phone. It works for 15 minutes and only once.',
  phones: 'Activated phones', activatedOn: 'Activated', removePhone: 'Remove', removeAsk: 'This phone will need a new code before the field app works on it again. Remove it?',
  noPhones: 'No phone is activated yet.', notInField: 'Open this page on a computer or in your phone’s browser, not in the field app.',
  assets: 'My assets', assetsHeld: 'Assets you hold', toAccept: 'Handovers waiting for you', openAssets: 'Open Assets',
  steps: 'Steps for you', nothing: 'Nothing here yet.', allClear: 'Nothing is waiting for you.', due: 'Due',
  today: 'Today', lastPunch: 'Last clock-in', noFieldAccess: 'You don’t use the field app.', mfa: 'Deciding team leave needs two-step sign-in.',
};
type Dict = typeof en;
const th: Dict = {
  title: 'พอร์ทัลพนักงาน', dashboard: 'แดชบอร์ด', work: 'งานของฉัน', details: 'ข้อมูลของฉัน', leave: 'การลา', attendance: 'การลงเวลา', supplies: 'เบิกพัสดุ', phone: 'โทรศัพท์ของฉัน',
  save: 'บันทึก', saved: 'บันทึกแล้ว', close: 'ปิด', cancel: 'ยกเลิก', remove: 'ลบ', none: 'ไม่มี', yes: 'ใช่', no: 'ไม่',
  name: 'ชื่อ', nameTh: 'ชื่อ (ไทย)', nickname: 'ชื่อเล่น', email: 'อีเมล', phoneNo: 'โทรศัพท์', empNo: 'รหัสพนักงาน', unit: 'หน่วยงาน', site: 'ไซต์ประจำ',
  position: 'ตำแหน่ง', supervisor: 'หัวหน้า', joined: 'วันเริ่มงาน', empType: 'ประเภทการจ้าง', probationEnd: 'สิ้นสุดทดลองงาน', contractEnd: 'สิ้นสุดสัญญา',
  permanent: 'ประจำ', probation: 'ทดลองงาน', contract: 'สัญญาจ้าง', intern: 'ฝึกงาน', temporary: 'ชั่วคราว',
  askChange: 'ขอให้ฝ่ายบุคคลแก้ไข', change: 'แก้ไข', newValue: 'ค่าใหม่', changeSent: 'ส่งให้ฝ่ายบุคคลแล้ว จะเปลี่ยนเมื่อฝ่ายบุคคลอนุมัติ',
  changeHelp: 'ฝ่ายบุคคลดูแลข้อมูลของคุณ อีเมล หน่วยงาน ตำแหน่ง และหัวหน้า ฝ่ายบุคคลเป็นผู้แก้ไข ติดต่อฝ่ายบุคคลโดยตรง',
  yourRequests: 'คำขอแก้ไขของคุณ', pendingHr: 'รอฝ่ายบุคคล', approved: 'อนุมัติแล้ว', rejected: 'ไม่อนุมัติ', cancelled: 'ยกเลิก', pending: 'รอ',
  f_full_name: 'ชื่อ', f_full_name_th: 'ชื่อ (ไทย)', f_nickname: 'ชื่อเล่น', f_phone: 'โทรศัพท์',
  balance: 'วันลาคงเหลือปีนี้', allowance: 'จาก', used: 'ใช้แล้ว', waiting: 'รออนุมัติ', request: 'ขอลา', type: 'ประเภท', from: 'ตั้งแต่', to: 'ถึง',
  part: 'ช่วงเวลา', full: 'เต็มวัน', am: 'ช่วงเช้า', pm: 'ช่วงบ่าย', reason: 'เหตุผล', sent: 'ส่งคำขอถึงหัวหน้าแล้ว', days: 'วัน',
  history: 'คำขอลาของคุณ', cancelReq: 'ยกเลิก', teamLeave: 'ใบลาของทีมที่รอคุณ', approve: 'อนุมัติ', reject: 'ไม่อนุมัติ', note: 'หมายเหตุ',
  last30: '30 วันล่าสุด', clockIn: 'เข้า', clockOut: 'ออก', fieldOnly: 'ลงเวลาเข้าออกในแอปภาคสนามบนโทรศัพท์', voided: 'ยกเลิกแล้ว', offline: 'ส่งภายหลัง',
  phoneHelp: 'แอปภาคสนามใช้ได้บนโทรศัพท์ที่เปิดใช้แล้วหนึ่งเครื่อง เมื่อใช้โทรศัพท์เครื่องใหม่ แอปจะขอรหัส 6 หลัก ขอรหัสที่นี่แล้วกรอกบนโทรศัพท์ภายใน 15 นาที',
  getCode: 'ขอรหัสเปิดใช้', yourCode: 'รหัสเปิดใช้ของคุณ', codeValid: 'กรอกรหัสนี้ในแอปภาคสนามบนโทรศัพท์เครื่องใหม่ ใช้ได้ 15 นาทีและครั้งเดียว',
  phones: 'โทรศัพท์ที่เปิดใช้', activatedOn: 'เปิดใช้เมื่อ', removePhone: 'ลบ', removeAsk: 'โทรศัพท์เครื่องนี้จะต้องใช้รหัสใหม่ก่อนใช้แอปภาคสนามอีกครั้ง ยืนยันการลบหรือไม่',
  noPhones: 'ยังไม่มีโทรศัพท์ที่เปิดใช้', notInField: 'เปิดหน้านี้บนคอมพิวเตอร์หรือเบราว์เซอร์ในโทรศัพท์ ไม่ใช่ในแอปภาคสนาม',
  assets: 'ทรัพย์สินของฉัน', assetsHeld: 'ทรัพย์สินที่คุณถือครอง', toAccept: 'การส่งมอบที่รอคุณรับ', openAssets: 'เปิดระบบทรัพย์สิน',
  steps: 'ขั้นตอนสำหรับคุณ', nothing: 'ยังไม่มีข้อมูล', allClear: 'ไม่มีงานรอคุณ', due: 'กำหนด',
  today: 'วันนี้', lastPunch: 'ลงเวลาล่าสุด', noFieldAccess: 'คุณไม่ได้ใช้แอปภาคสนาม', mfa: 'การอนุมัติใบลาของทีมต้องยืนยันตัวตนสองขั้นตอน',
};
export type TKey = keyof Dict;
export const tx = (k: TKey) => (lang === 'th' ? th : en)[k];
