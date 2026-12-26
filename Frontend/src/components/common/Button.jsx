
function Button({
  children,
  variant = "primary",
  className = "",
  onClick,
  type = "button",
  disabled = false,
}) {
  const baseStyles =
    "inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-50";

  const variants = {
    primary: "bg-blue-700 text-white hover:bg-blue-800",
    secondary: "bg-slate-100 text-slate-800 hover:bg-slate-200",
    outline: "border border-blue-700 text-blue-700 hover:bg-blue-50",
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseStyles} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export default Button;
