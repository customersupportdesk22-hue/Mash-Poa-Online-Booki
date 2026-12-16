// GiftedPay and LipaWin automatic M-Pesa STK. Keys live only in hosting environment variables.
// A ticket is issued only after this server has checked the payment with the provider itself.
module.exports = function providers(d) {
  const PROMPT_MS = 150000, busy = new Set();
  const NAMES = { giftedpay: "GiftedPay", lipawin: "LipaWin" };
  const env = process.env;
  const ready = p => p === "giftedpay" ? !!env.GIFTEDPAY_API_KEY : !!(env.LIPAWIN_API_KEY && Number(env.LIPAWIN_BUSINESS_ID) > 0);
  const open = h => h && ["initiating", "initiated"].includes(h.status) && Date.now() - (h.startedAt || 0) < PROMPT_MS;

  async function call(url, opts) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
    try { const r = await fetch(url, { ...opts, signal: ctl.signal }); return { ok: r.ok, data: await r.json().catch(() => ({})) }; }
    finally { clearTimeout(t); }
  }

  // Finds why a payment failed. M-Pesa codes: 1 low balance, 2001 wrong PIN, 1032 cancelled, 1037 timeout.
  function reason(result) {
    const raw = JSON.stringify(result || {});
    const code = (raw.match(/"(?:result_?code|error_code|response_code|code)"\s*:\s*"?(\d+)/i) || [])[1];
    const byCode = { "1": "insufficient balance", "2001": "wrong pin", "1032": "cancelled", "1037": "timeout" }[code];
    return byCode || raw;
  }

  async function fail(p, c, b, why, isTimeout) {
    const h = b[p];
    b[p] = { ...h, status: isTimeout ? "timeout" : "failed", failReason: d.clip(why, 160), failedAt: Date.now() };
    await d.save("bookings", b);
    const kind = isTimeout ? "pending" : d.reasonKind(why);
    if (c) {
      const text = kind === "pending" ? "We have not yet received confirmation of your M-Pesa payment. If you have already paid, please wait while Mash Poa support verifies it. Otherwise tap Pay to try again."
        : kind === "insufficient" ? "Your M-Pesa payment was not completed because of insufficient funds. Please top up and try again."
        : kind === "wrong-pin" ? "The M-Pesa PIN entered was incorrect. Please tap Pay and try again."
        : "Your M-Pesa payment was not completed" + (kind === "cancelled" ? " because it was cancelled" : "") + ". Please tap Pay to try again.";
      d.setCardError(c, b.ref, kind, text);
      d.io.to(c._id).emit("hashpay:result", { ref: b.ref, success: false, message: "Payment not completed. Tap Pay to try again." });
    }
    d.alertStaff(NAMES[p] + (isTimeout ? " NO CONFIRMATION (check before issuing a ticket)" : " PAYMENT FAILED") + "\nBooking: " + b.ref + "\nReason: " + d.clip(why, 250));
  }

  // One status check. Safe to call from polling and from the GiftedPay callback.
  async function verify(p, ref, id) {
    if (busy.has(ref)) return false;
    busy.add(ref);
    try {
      const b = await d.one("bookings", { ref }), h = b && b[p];
      if (!h || h.id !== id || b.status === "paid" || !["initiated", "timeout"].includes(h.status)) return true;
      let result, status, paid, phone, receipt;
      if (p === "giftedpay") {
        const r = await call("https://mpesa.gifted.co.ke/api/payments/verify", { method: "POST", headers: { Authorization: "Bearer " + env.GIFTEDPAY_API_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ checkoutRequestId: id }) });
        result = r.data; status = String(result.status || "").toLowerCase();
        const x = result.data || {}; paid = Number(x.amount); phone = x.phone_number; receipt = x.mpesa_receipt_number;
        if (!status || status === "pending") return false;
      } else {
        const r = await call("https://lipawin.com/api/transaction_status.php?transaction_id=" + encodeURIComponent(id), { headers: { "X-Api-Key": env.LIPAWIN_API_KEY } });
        result = r.data; status = String(result.status || "").toLowerCase();
        paid = Number(result.amount); phone = result.msisdn; receipt = result.mpesa_receipt;
        if (!r.ok || !status || status === "pending") return false;
      }
      const c = d.chatForBooking(ref);
      if (status !== (p === "giftedpay" ? "completed" : "success")) {
        if (h.status === "initiated") await fail(p, c, b, reason(result), false);
        return true;
      }
      if (paid !== Number(h.amount) || d.toMsisdn(phone) !== h.msisdn) {
        b[p] = { ...h, status: "review" }; await d.save("bookings", b);
        d.alertStaff(NAMES[p] + " PAYMENT MISMATCH, check manually\nBooking: " + ref + "\nAmount: " + paid + " / expected " + h.amount + "\nPhone: " + phone + " / expected " + h.msisdn);
        return true;
      }
      b[p] = { ...h, status: "paid", receipt: d.clip(receipt || id, 80), paidAt: Date.now() };
      b.paymentProvider = NAMES[p];
      await d.record({ _id: p + ":" + id, bookingRef: ref, amount: paid, msisdn: h.msisdn, receipt: b[p].receipt, receivedAt: Date.now() });
      await d.issueTicket(c, b);
      d.chatTelegram("✅ " + NAMES[p].toUpperCase() + " PAYMENT VERIFIED\nBooking: " + ref + "\nAmount: KES " + paid + "\nReceipt: " + b[p].receipt);
      return true;
    } catch (e) { console.error(NAMES[p] + " verify error:", e.message); return false; }
    finally { busy.delete(ref); }
  }

  async function poll(p, ref, id) {
    const every = p === "giftedpay" ? 5000 : 3000, until = Date.now() + PROMPT_MS;
    while (Date.now() < until) {
      await new Promise(r => setTimeout(r, every));
      if (await verify(p, ref, id)) return;
    }
    const b = await d.one("bookings", { ref }), h = b && b[p];
    if (h && h.id === id && h.status === "initiated" && b.status !== "paid") await fail(p, d.chatForBooking(ref), b, "timeout", true);
  }

  async function initiate(p, c, b, phone) {
    const msisdn = d.toMsisdn(phone), amount = Number(b.amount) || 0;
    if (!ready(p) || !msisdn || amount < 1) {
      d.setCardError(c, b.ref, "failed", "We could not start the M-Pesa prompt. Please wait while Mash Poa support assists you.");
      d.alertStaff(NAMES[p] + " STK NOT STARTED for " + b.ref + ". Check the " + (p === "giftedpay" ? "GIFTEDPAY_API_KEY" : "LIPAWIN_API_KEY and LIPAWIN_BUSINESS_ID") + " setting.");
      return false;
    }
    if (open(b.giftedpay) || open(b.lipawin)) return false;
    const h = { status: "initiating", msisdn, amount, startedAt: Date.now() };
    b[p] = h; await d.save("bookings", b);
    try {
      let r, id;
      if (p === "giftedpay") {
        const s = await d.one("settings", { _id: "global" });
        r = await call("https://mpesa.gifted.co.ke/api/payments/process", { method: "POST", headers: { Authorization: "Bearer " + env.GIFTEDPAY_API_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ phone_number: msisdn, amount, account_reference: (s && s.giftedpayAccountNumber) || b.ref, transaction_desc: "Mash Poa ticket", callback_url: d.base + "/api/giftedpay/callback" }) });
        id = r.data.checkout_request_id || r.data.checkoutRequestId || (r.data.data && (r.data.data.checkout_request_id || r.data.data.checkoutRequestId));
        if (!r.ok || r.data.success === false || !id) throw new Error(r.data.message || r.data.detail || "Provider rejected request");
      } else {
        r = await call("https://lipawin.com/api/stk_push.php", { method: "POST", headers: { "X-Api-Key": env.LIPAWIN_API_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ amount, msisdn, business_id: Number(env.LIPAWIN_BUSINESS_ID), reference: String(b.ref).slice(0, 20), description: "Mash Poa ticket" }) });
        id = r.data.transaction_id;
        if (!r.ok || r.data.success !== true || !id) throw new Error(r.data.error || r.data.message || "Provider rejected request");
      }
      id = String(id);
      b[p] = { ...h, status: "initiated", id }; await d.save("bookings", b);
      d.setCardState(c, b.ref, "pending", id);
      d.chatTelegram("📲 " + NAMES[p].toUpperCase() + " STK INITIATED\nBooking: " + b.ref + "\nAmount: KES " + amount + "\nPhone: " + msisdn);
      poll(p, b.ref, id).catch(e => console.error(e.message));
      return true;
    } catch (e) {
      b[p] = { ...h, status: "failed", failReason: d.clip(e.message, 160) }; await d.save("bookings", b);
      d.setCardError(c, b.ref, "failed", "We could not send your M-Pesa prompt. Please tap Pay to try again.");
      d.alertStaff(NAMES[p] + " STK request failed for " + b.ref + ": " + d.clip(e.message, 160));
      return false;
    }
  }

  // The callback is only a trigger: its contents are never trusted to issue a ticket.
  async function giftedCallback(body) {
    const x = body || {}, y = x.data || (x.Body && x.Body.stkCallback) || x;
    const id = String(y.checkout_request_id || y.checkoutRequestId || y.CheckoutRequestID || x.checkout_request_id || x.checkoutRequestId || "");
    if (!id) return;
    const b = await d.one("bookings", { "giftedpay.id": id });
    if (b) await verify("giftedpay", b.ref, id);
  }

  return { initiate, giftedCallback, ready };
};
