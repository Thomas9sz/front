"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Clock, RefreshCw, LogIn, Shield } from "lucide-react"

export default function SessionExpiredPage() {
  const router = useRouter()

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-2xl">
        <Card className="border-t-4 border-t-[var(--color-z-blue)] shadow-xl">
          <CardHeader className="space-y-6 pb-8 pt-10 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[var(--color-z-blue)]/10">
              <Clock className="h-10 w-10 text-[var(--color-z-blue)]" />
            </div>

            <div className="space-y-3">
              <CardTitle className="text-3xl font-bold text-[var(--color-z-blue)]">Sesión Expirada</CardTitle>
              <CardDescription className="text-base leading-relaxed text-gray-600">
                Tu sesión ha expirado por seguridad. Por favor, inicia sesión nuevamente para continuar.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-6 pb-10">
            <div className="space-y-4 rounded-lg bg-blue-50 p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0033A0]/10">
                  <Shield className="h-5 w-5 text-[var(--color-z-blue)]" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-semibold text-[var(--color-z-blue)]">¿Por qué expiró mi sesión?</h3>
                  <p className="text-sm text-gray-600">
                    Por tu seguridad, las sesiones expiran después de un período de inactividad. Esto protege tu
                    información personal y mantiene tus datos seguros.
                  </p>
                </div>
              </div>
            </div>

            <Button
              onClick={() => router.push("/login")}
              className="w-full bg-[var(--color-mid-blue)] py-6 text-base font-semibold hover:bg-[var(--color-z-blue)]"
              size="lg"
            >
              <LogIn className="mr-2 h-5 w-5" />
              Volver a Iniciar Sesión
            </Button>

            <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
              <RefreshCw className="h-4 w-4" />
              <span>Serás redirigido al portal de inicio de sesión</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
