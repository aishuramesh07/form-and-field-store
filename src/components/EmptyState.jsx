import { Link } from "react-router-dom";

export default function EmptyState({ title, message, action = "Explore the collection", to = "/" }) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">✳</span>
      <h2>{title}</h2>
      <p>{message}</p>
      <Link to={to} className="button button-dark">{action}</Link>
    </div>
  );
}
