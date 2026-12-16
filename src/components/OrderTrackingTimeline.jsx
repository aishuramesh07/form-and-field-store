import { useEffect, useRef, useState } from "react";
import { getOrderTrackingStageIndex, ORDER_TRACKING_STAGES } from "../data/orderTracking.js";

const MILESTONE_LABELS = [
  "Packed with Love",
  "Dispatched",
  "Regional Transit Hub",
  "Out for Delivery",
  "Delivered at Home!",
];

function DeliveryTruck() {
  return (
    <svg viewBox="0 0 64 40" aria-hidden="true">
      <path d="M4 8h34v22H4z" fill="#fffdf8" stroke="#163a28" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M38 16h12l9 9v5H38z" fill="#fffdf8" stroke="#163a28" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M43 18v7h11" fill="none" stroke="#163a28" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M10 13h20v12H10z" fill="#dbe6d6" />
      <circle cx="17" cy="31" r="5" fill="#163a28" />
      <circle cx="48" cy="31" r="5" fill="#163a28" />
      <circle cx="17" cy="31" r="2" fill="#f8f6f0" />
      <circle cx="48" cy="31" r="2" fill="#f8f6f0" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

export default function OrderTrackingTimeline({ order }) {
  const [isDriving, setIsDriving] = useState(false);
  const [driveKey, setDriveKey] = useState(0);
  const driveTimeout = useRef(null);
  const currentIndex = getOrderTrackingStageIndex(order);
  const deliveryName = order.customer_name?.trim() || "Your";
  const truckProgress = `${(currentIndex / (ORDER_TRACKING_STAGES.length - 1)) * 100}%`;

  useEffect(() => () => window.clearTimeout(driveTimeout.current), []);

  function watchTruckDrive() {
    if (order.status === "cancelled" || isDriving) return;
    window.clearTimeout(driveTimeout.current);
    setDriveKey((key) => key + 1);
    setIsDriving(true);
    driveTimeout.current = window.setTimeout(() => setIsDriving(false), 3000);
  }

  return (
    <section className={`order-tracking delivery-tracker${order.status === "cancelled" ? " is-cancelled" : ""}`} aria-label="Order delivery progress">
      <header className="delivery-tracker-heading">
        <h3><span aria-hidden="true">✨</span> FOLLOW YOUR DELIVERY IN REAL-TIME</h3>
        <button
          type="button"
          className="watch-truck-button"
          onClick={watchTruckDrive}
          disabled={order.status === "cancelled" || isDriving}
        >
          <span aria-hidden="true">▷</span>
          {isDriving ? "Truck's on the way!" : "Watch Truck Drive Home"}
        </button>
      </header>

      <div className="delivery-route">
        <div className="delivery-route-labels">
          <strong>Forest Hub</strong>
          <strong>{deliveryName === "Your" ? "Your Home" : `${deliveryName}'s Home`}</strong>
        </div>
        <div className="delivery-roadway" style={{ "--delivery-progress": truckProgress }}>
          <div className="delivery-road" aria-hidden="true" />
          <div
            key={driveKey}
            className={`delivery-truck${isDriving ? " is-driving" : ""}`}
            onAnimationEnd={() => {
              window.clearTimeout(driveTimeout.current);
              setIsDriving(false);
            }}
          >
            <span className="truck-speech-bubble">Honk Honk!</span>
            <DeliveryTruck />
          </div>
        </div>
      </div>

      <ol className="delivery-milestones">
        {ORDER_TRACKING_STAGES.map((stage, index) => {
          const reached = index <= currentIndex;
          const isCurrent = order.status !== "cancelled" && order.status !== "delivered" && index === currentIndex;
          const isComplete = order.status === "cancelled"
            ? reached
            : index < currentIndex || (order.status === "delivered" && index === currentIndex);
          const timestamp = order[stage.timestampField];
          const timestampLabel = !reached
            ? "Coming up"
            : timestamp
              ? new Date(timestamp).toLocaleString()
              : "Time not recorded";
          const stageState = isCurrent ? "is-current" : isComplete ? "is-complete" : "is-upcoming";
          const marker = index === 3
            ? <DeliveryTruck />
            : index === 4
              ? <HomeIcon />
              : isComplete
                ? <span aria-hidden="true">✓</span>
                : <span aria-hidden="true">{index + 1}</span>;

          return (
            <li className={`delivery-milestone ${stageState}`} key={stage.status} aria-current={isCurrent ? "step" : undefined}>
              <span className="milestone-marker" aria-hidden="true">{marker}</span>
              <div className="milestone-copy">
                <strong>{MILESTONE_LABELS[index]}</strong>
                <span>{timestampLabel}</span>
              </div>
            </li>
          );
        })}
      </ol>
      {order.status === "cancelled" && (
        <p className="tracking-cancelled delivery-cancelled">
          <strong>Cancelled</strong> · {new Date(order.cancelled_at || order.updated_at).toLocaleString()}
          {order.cancellation_reason && <span> · Reason: {order.cancellation_reason}</span>}
        </p>
      )}
    </section>
  );
}
