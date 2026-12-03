import type { Metadata } from "next";
import { orders } from "@/lib/data";
import { fmtDate, humanize, usd } from "@/lib/caseInsights";

export const metadata: Metadata = {
  title: "Orders – Alpine Outdoor Support Copilot",
};

export default function OrdersPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
      <p className="mt-1 text-sm text-gray-600">{orders.length} mock orders used by the rules engine.</p>
      <div className="mt-5 overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-gray-50 text-left text-xs tracking-wide text-gray-500 uppercase">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Ordered</th>
              <th className="px-4 py-3">Shipping</th>
              <th className="px-4 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {orders.map((o) => (
              <tr key={o.order_id} className="align-top">
                <td className="px-4 py-3 font-mono text-xs font-semibold text-gray-800">{o.order_id}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900">{o.customer_name}</p>
                  <p className="text-xs text-gray-500">{o.customer_email}</p>
                </td>
                <td className="px-4 py-3 text-gray-800">
                  {o.items.map((i) => (
                    <p key={i.sku}>
                      {i.name}
                      {i.quantity > 1 && <span className="text-gray-500"> × {i.quantity}</span>}
                    </p>
                  ))}
                </td>
                <td className="px-4 py-3 text-gray-700">{fmtDate(o.order_date)}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                      o.status === "delivered" ? "bg-brand-100 text-brand-800" : "bg-sky-100 text-sky-800"
                    }`}
                  >
                    {humanize(o.status)}
                  </span>
                  <p className="mt-1 text-xs text-gray-500">
                    {o.delivery_date
                      ? fmtDate(o.delivery_date)
                      : `est. ${o.estimated_delivery_date ? fmtDate(o.estimated_delivery_date) : "unknown"}`}
                  </p>
                </td>
                <td className="px-4 py-3 text-right font-medium text-gray-900 tabular-nums">{usd(o.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
