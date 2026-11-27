function FormError({ children, success = false }) {
  if (!children) return null
  return (
    <p
      className={`m-0 text-[13px] leading-[1.55] ${success ? 'text-success' : 'text-error'}`}
      role={success ? 'status' : 'alert'}
    >
      {children}
    </p>
  )
}

export default FormError
