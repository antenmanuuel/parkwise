import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaBell, FaCalendarAlt, FaChevronRight, FaCreditCard, FaIdCard,
  FaMapMarkedAlt, FaReceipt, FaUserCircle, FaCalendarPlus
} from "react-icons/fa";
import { LotService } from "../utils/api";
import { sbuLocations } from "../utils/sbuLocations";
import { lotCode } from "../utils/lots";

// Official 2025-26 rates from Stony Brook Mobility & Parking Services
const RATES = [
  { name: "Commuter Core", detail: "Lots 2, 3, 6A", price: "$135", unit: "/ semester" },
  { name: "Commuter Perimeter", detail: "Lots 5, 5A, 5B, 40", price: "$90", unit: "/ semester" },
  { name: "Residential Perimeter", detail: "Your assigned zone", price: "$90", unit: "/ semester" },
  { name: "Faculty/Staff Red Zone", detail: "Red Zone lots", price: "Free", unit: "" },
  { name: "Visitor pay-by-plate", detail: "$17.50 daily max", price: "$2.50", unit: "/ hour" },
  { name: "EV charging", detail: "ChargePoint stations", price: "$1.86", unit: "/ hour" },
];

// Stats strip is 2 columns on mobile, 4 on desktop; dividers sit between columns only
const STAT_CELL_CLASSES = ["", "pl-6 border-l", "md:pl-6 md:border-l", "pl-6 border-l"];

const BUILDINGS = [...new Map(sbuLocations.map(b => [b.name, b])).values()]
  .sort((a, b) => a.name.localeCompare(b.name));

// Distance in meters between [lng, lat] and { latitude, longitude }
const distanceMeters = ([lng, lat], location) => {
  const toRad = deg => deg * Math.PI / 180;
  const dLat = toRad(location.latitude - lat);
  const dLng = toRad(location.longitude - lng);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat)) * Math.cos(toRad(location.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6371e3 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const Home = ({ darkMode, isAuthenticated, user }) => {
  const navigate = useNavigate();
  const [lots, setLots] = useState([]);
  const [lotsLoaded, setLotsLoaded] = useState(false);
  const [buildingName, setBuildingName] = useState("");

  useEffect(() => {
    LotService.getAll({ status: "Active" }, 1, 200).then(result => {
      if (result.success) setLots(result.data.lots);
      setLotsLoaded(true);
    });
  }, []);

  const building = BUILDINGS.find(b => b.name === buildingName);
  const nearestLots = useMemo(() => {
    if (!building) return [];
    return lots
      .filter(lot => lot.location?.latitude && lot.location?.longitude)
      .map(lot => ({ ...lot, distance: distanceMeters(building.coordinates, lot.location) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 4);
  }, [building, lots]);

  const stats = [
    { label: "Lots & garages", value: lots.length },
    { label: "Spaces open now", value: lots.reduce((sum, lot) => sum + (lot.availableSpaces || 0), 0), note: "est." },
    { label: "Visitor pay-by-plate lots", value: lots.filter(lot => lot.features?.isMetered).length },
    { label: "Lots with EV charging", value: lots.filter(lot => lot.features?.isEV).length },
  ];

  const shortcuts = [
    { label: "Reservations", description: "Upcoming and past bookings", route: "/past-reservations", icon: FaCalendarAlt },
    { label: "Permits", description: "Your permits and their status", route: "/past-permits", icon: FaIdCard },
    { label: "Citations", description: "Pay or review tickets", route: "/past-citations", icon: FaReceipt },
    { label: "Billing", description: "Payments, refunds, and receipts", route: "/billing", icon: FaCreditCard },
    { label: "Notifications", description: "Alerts about your account", route: "/notifications", icon: FaBell },
    { label: "Profile", description: "Personal info and vehicles", route: "/profile", icon: FaUserCircle },
    ...(user?.userType === "faculty"
      ? [{ label: "Event parking", description: "Request parking for an event", route: "/faculty/event-parking-request", icon: FaCalendarPlus }]
      : []),
  ];

  const dashboardRoute = user?.userType === "admin" ? "/admin-dashboard"
    : user?.userType === "faculty" ? "/faculty-dashboard" : "/dashboard";

  const t = {
    heading: darkMode ? "text-white" : "text-gray-900",
    body: darkMode ? "text-gray-300" : "text-gray-600",
    muted: darkMode ? "text-gray-400" : "text-gray-500",
    border: darkMode ? "border-gray-700" : "border-gray-200",
    divide: darkMode ? "divide-gray-700" : "divide-gray-200",
    surface: darkMode ? "bg-gray-800" : "bg-white",
    rowHover: darkMode ? "hover:bg-gray-700/50" : "hover:bg-gray-50",
    input: darkMode ? "bg-gray-800 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900",
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      {/* Hero: building search */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-10 lg:gap-14 items-start">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sbu">
            Stony Brook University · Parking
          </p>
          <h1 className={`mt-3 text-4xl md:text-5xl font-semibold tracking-tight leading-[1.1] ${t.heading}`}>
            Park closer to where you're going.
          </h1>
          <p className={`mt-4 text-lg max-w-xl ${t.body}`}>
            Pick a campus building to see the nearest lots, who can park there, and how many spaces are open.
          </p>

          <label htmlFor="building" className={`block mt-8 text-sm font-medium ${t.heading}`}>
            Where are you headed?
          </label>
          <select
            id="building"
            value={buildingName}
            onChange={e => setBuildingName(e.target.value)}
            className={`mt-2 w-full min-w-0 max-w-md rounded-md border px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-sbu/40 ${t.input}`}
          >
            <option value="">Choose a building…</option>
            {BUILDINGS.map(b => <option key={b.name} value={b.name}>{b.name}</option>)}
          </select>

          {building && (
            <div className={`mt-5 max-w-xl rounded-md border ${t.border} ${t.surface}`}>
              <div className={`px-4 py-2.5 text-xs font-medium uppercase tracking-wider border-b ${t.border} ${t.muted}`}>
                Closest to {building.name}
              </div>
              {!lotsLoaded ? (
                <p className={`px-4 py-4 text-sm ${t.muted}`}>Loading lots…</p>
              ) : nearestLots.length === 0 ? (
                <p className={`px-4 py-4 text-sm ${t.muted}`}>No lot data available right now.</p>
              ) : (
                <ul className={`divide-y ${t.divide}`}>
                  {nearestLots.map(lot => (
                    <li key={lot._id} className="flex items-center gap-4 px-4 py-3">
                      <span
                        className="flex size-10 shrink-0 items-center justify-center rounded bg-sbu text-sm font-bold text-white"
                        aria-hidden="true"
                      >
                        {lotCode(lot.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`font-medium ${t.heading}`}>{lot.name}</p>
                        <p className={`truncate text-sm ${t.muted}`}>{lot.permitTypes?.join(" · ")}</p>
                      </div>
                      <div className="text-right text-sm tabular-nums">
                        <p className={t.heading}>{Math.round(lot.distance)} m</p>
                        <p className={t.muted}>{Math.max(1, Math.ceil(lot.distance / 80))} min walk</p>
                      </div>
                      <div className={`hidden sm:block w-20 text-right text-sm tabular-nums ${t.body}`}>
                        {lot.availableSpaces} open
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className={`px-4 py-2.5 border-t ${t.border}`}>
                <Link to="/find-parking" className="text-sm font-medium text-sbu hover:underline">
                  Open the parking map →
                </Link>
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {user?.userType !== "admin" && (
              <button
                onClick={() => navigate("/find-parking")}
                className="rounded-md bg-sbu px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-sbu-dark"
              >
                Find parking
              </button>
            )}
            {isAuthenticated ? (
              <button
                onClick={() => navigate(dashboardRoute)}
                className={`rounded-md border px-5 py-2.5 text-sm font-medium transition-colors ${t.border} ${t.heading} ${t.rowHover}`}
              >
                Go to dashboard
              </button>
            ) : (
              <>
                <button
                  onClick={() => navigate("/register")}
                  className={`rounded-md border px-5 py-2.5 text-sm font-medium transition-colors ${t.border} ${t.heading} ${t.rowHover}`}
                >
                  Create account
                </button>
                <Link to="/login" className={`text-sm font-medium hover:underline ${t.body}`}>Log in</Link>
              </>
            )}
          </div>
        </div>

        <figure className="min-w-0">
          <img
            src="https://news.stonybrook.edu/wp-content/uploads/2023/12/fall-2023-sunset.jpg"
            alt="Aerial view of Stony Brook University's campus in the fall"
            className="aspect-[4/3] w-full rounded-lg object-cover"
          />
          <figcaption className={`mt-2 text-xs ${t.muted}`}>West Campus, fall 2023. Photo: Stony Brook University.</figcaption>
        </figure>
      </section>

      {/* Live stats from the lot database */}
      <section className={`mt-14 grid grid-cols-2 md:grid-cols-4 border-y ${t.border}`}>
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={`py-6 ${t.border} ${STAT_CELL_CLASSES[index]}`}
          >
            <p className={`text-3xl font-semibold tabular-nums ${t.heading}`}>
              {lotsLoaded ? stat.value.toLocaleString() : "—"}
              {stat.note && <span className={`ml-1 text-sm font-normal ${t.muted}`}>{stat.note}</span>}
            </p>
            <p className={`mt-1 text-sm ${t.muted}`}>{stat.label}</p>
          </div>
        ))}
      </section>

      <div className="mt-14 grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-10 lg:gap-14">
        {/* Shortcuts */}
        <section className="min-w-0">
          <h2 className={`text-lg font-semibold ${t.heading}`}>
            {isAuthenticated ? "Your parking" : "Get started"}
          </h2>
          {isAuthenticated ? (
            <ul className={`mt-4 rounded-md border divide-y ${t.border} ${t.divide} ${t.surface}`}>
              {shortcuts.map(shortcut => (
                <li key={shortcut.route}>
                  <Link to={shortcut.route} className={`flex items-center gap-4 px-4 py-3.5 transition-colors ${t.rowHover}`}>
                    <shortcut.icon className={`size-4 shrink-0 ${t.muted}`} aria-hidden="true" />
                    <span className="flex-1">
                      <span className={`block text-sm font-medium ${t.heading}`}>{shortcut.label}</span>
                      <span className={`block text-sm ${t.muted}`}>{shortcut.description}</span>
                    </span>
                    <FaChevronRight className={`size-3 ${t.muted}`} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className={`mt-4 rounded-md border p-5 ${t.border} ${t.surface}`}>
              <FaMapMarkedAlt className="size-5 text-sbu" aria-hidden="true" />
              <p className={`mt-3 text-sm ${t.body}`}>
                Anyone can browse lots and the campus map. Create an account to reserve spaces,
                buy a permit, save your vehicles, and pay citations online.
              </p>
              <div className="mt-4 flex gap-4 text-sm font-medium">
                <Link to="/register" className="text-sbu hover:underline">Create account</Link>
                <Link to="/login" className={`hover:underline ${t.body}`}>Log in</Link>
              </div>
            </div>
          )}
        </section>

        {/* Official rates */}
        <section className="min-w-0">
          <div className="flex items-baseline justify-between">
            <h2 className={`text-lg font-semibold ${t.heading}`}>Permits and rates</h2>
            <a
              href="https://www.stonybrook.edu/mobility-and-parking/parking/"
              target="_blank"
              rel="noopener noreferrer"
              className={`text-sm hover:underline ${t.muted}`}
            >
              Source: SBU Parking ↗
            </a>
          </div>
          <table className={`mt-4 w-full rounded-md border text-sm ${t.border} ${t.surface}`}>
            <tbody className={`divide-y ${t.divide}`}>
              {RATES.map(rate => (
                <tr key={rate.name}>
                  <td className="px-4 py-3">
                    <span className={`block font-medium ${t.heading}`}>{rate.name}</span>
                    <span className={`block ${t.muted}`}>{rate.detail}</span>
                  </td>
                  <td className={`px-4 py-3 text-right whitespace-nowrap tabular-nums ${t.heading}`}>
                    <span className="font-semibold">{rate.price}</span>
                    {rate.unit && <span className={`ml-1 ${t.muted}`}>{rate.unit}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
};

export default Home;
