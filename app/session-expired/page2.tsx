"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertCircle } from "lucide-react"

export default function SesionExpiradaPage() {
  const router = useRouter()

  const handleVolverLogin = () => {
    router.push("/login")
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[var(--color-z-blue-light)] to-white p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
            <AlertCircle className="h-8 w-8 text-red-600" />
          </div>
          <CardTitle className="text-2xl font-bold text-[var(--color-z-blue-dark)]">Sesión Expirada</CardTitle>
          <CardDescription className="text-base">
            Tu sesión ha expirado por seguridad. Por favor, inicia sesión nuevamente para continuar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-[var(--color-z-blue-light)] p-4 text-sm text-[var(--color-z-blue-dark)]">
            <p className="font-medium mb-2">¿Por qué sucedió esto?</p>
            {/* <ul className="list-disc list-inside space-y-1 text-sm">
              <li>Tu sesión ha estado inactiva por mucho tiempo</li>
              <li>El token de autenticación ha expirado</li>
              <li>Se detectó un problema de seguridad</li>
            </ul> */}
          </div>
          <Button
            onClick={handleVolverLogin}
            className="w-full bg-[var(--color-z-blue)] hover:bg-[var(--color-z-blue-dark)]"
          >
            Volver a Iniciar Sesión
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
