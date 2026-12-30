function Button({
  children,
  variant = "primary",
  type = "button",
  className = "",
  ...props
}) {
  const baseStyles =
    "inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium tracking-wide transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70] focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-50";

  const variants = {
    primary:
      "bg-[#B59A70] text-white hover:bg-[#9F845B] shadow-2xs",
    outline:
      "border border-[#B59A70] bg-transparent text-[#252525] hover:bg-[#F2EEE6]",
    ghost:
      "text-[#777777] hover:text-[#252525] hover:bg-[#F7F5F0]",
  };

  return (
    <button
      type={type}
      className={`${baseStyles} ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export default Button;
