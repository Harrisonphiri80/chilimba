/** Today as YYYY-MM-DD (UTC). FAKE_TODAY lets you demo late payments without waiting. */
export const today = () => process.env.FAKE_TODAY || new Date().toISOString().slice(0, 10);
