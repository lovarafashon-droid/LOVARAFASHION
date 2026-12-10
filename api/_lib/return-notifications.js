'use strict';

function clean(value, fallback = '') {
  return String(value == null ? fallback : value).replace(/[<>]/g, '').trim();
}

function requestLabel(type) {
  return String(type || '').toLowerCase() === 'exchange' ? 'الاستبدال' : 'الاسترجاع';
}

function buildReturnNotification(request, status) {
  const name = clean(`${request.firstName || ''} ${request.lastName || ''}`, 'عميل LOVARA');
  const orderNumber = clean(request.orderNumber, 'طلبك');
  const label = requestLabel(request.type);
  const approved = status === 'approved';
  const subject = `LOVARA | تم ${approved ? 'قبول' : 'رفض'} طلب ${label}`;
  const text = approved
    ? `مرحبًا ${name}\n\nتم قبول طلب ${label} الخاص بالطلب رقم ${orderNumber}.\nسنتواصل معك في أقرب وقت لاستكمال الخطوات.\n\nشكرًا لثقتك في LOVARA.`
    : `مرحبًا ${name}\n\nنأسف لإبلاغك بأنه تم رفض طلب ${label} الخاص بالطلب رقم ${orderNumber} بعد المراجعة.\nإذا كان لديك أي استفسار، تواصلي معنا عبر قنوات LOVARA لخدمتك.`;
  const html = text.split('\n').map(line => line ? `<p>${line}</p>` : '<br>').join('');
  return { to: clean(request.email).toLowerCase(), subject, text, html };
}

module.exports = { clean, buildReturnNotification };
