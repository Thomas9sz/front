export function Footer() {
  return (
    <footer className="mt-auto border-t border-border bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <p className="text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} Seguros Colectivos. Todos los derechos reservados. La información proporcionada
          está sujeta a los términos y condiciones de cada póliza.
        </p>
      </div>
    </footer>
  )
}
