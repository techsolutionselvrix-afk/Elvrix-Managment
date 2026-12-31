const india = { timeZone: "Asia/Kolkata" };
const calendar = new Intl.DateTimeFormat('en-CA',{...india,year:'numeric',month:'2-digit',day:'2-digit'})
export const indiaDay=(instant:string|number)=>calendar.format(new Date(instant))
export const addedTime=(instant:string)=>formatDate(instant)+', '+formatTime(instant)
export const rupees = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
export const formatDate = (date: Date | string) =>
  new Intl.DateTimeFormat("en-IN", { ...india, dateStyle: "medium" }).format(
    new Date(date),
  );
export const formatTime = (date: Date | string) =>
  new Intl.DateTimeFormat("en-IN", {
    ...india,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(date));
