"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Shield, Loader2, AlertCircle, Award as IdCard, Key, Mail } from "lucide-react"
import { apiClient } from "@/lib/api"
import { formatRut, validateRut, parseRut } from "@/lib/rut-validator"
import { saveAuth } from "@/lib/auth"

export default function LoginPage() {
  const router = useRouter()
  const [step, setStep] = useState<"login" | "otp">("login")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>("")
  const [canRequestNewOtp, setCanRequestNewOtp] = useState(false)
  const [resendLoading, setResendLoading] = useState(false)

  // Login form
  const [rut, setRut] = useState("")
  const [numeroSerie, setNumeroSerie] = useState("")
  const [solicitudGuid, setSolicitudGuid] = useState("")

  // OTP form
  const [otp, setOtp] = useState("")

  const handleRutChange = (value: string) => {
    const formatted = formatRut(value)
    setRut(formatted)
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!validateRut(rut)) {
      setError("RUT inválido")
      return
    }

    if (!numeroSerie.trim()) {
      setError("Número de serie requerido")
      return
    }

    const parsed = parseRut(rut)
    if (!parsed) {
      setError("Error al procesar el RUT")
      return
    }

    setLoading(true)

    const response = await apiClient.startLogin({
      rut: parsed.rut,
      dv: parsed.dv,
      numeroSerie: numeroSerie.trim(),
    })

    setLoading(false)

    if (response.success && response.data) {
      setSolicitudGuid(response.data)
      setStep("otp")
    } else {
      setError(response.message || "Error al iniciar sesión")
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!otp.trim()) {
      setError("Código de verificación requerido")
      return
    }

    setLoading(true)

    const response: any = await apiClient.verifyOtp({
      solicitudGuid,
      otp: otp.trim(),
    })

    setLoading(false)

    if (response.success && response.data) {
      saveAuth(response.data, solicitudGuid)
      router.push("/polizas")
    } else {
      if (response.statusCode === 400) {
        setError(response.message || "Código de verificación inválido")
        setCanRequestNewOtp(false)
      } else if (response.statusCode === 409) {
        setError(
          response.message || "Has superado el número máximo de intentos. Solicita un nuevo código de verificación.",
        )
        setCanRequestNewOtp(true)
      } else {
        setError(response.message || "Error al verificar código")
        setCanRequestNewOtp(false)
      }
    }
  }

  const handleRequestNewOtp = async () => {
    setError("")
    setResendLoading(true)

    const response = await apiClient.requestNewOtp({
      SolicitudGuid: solicitudGuid,
      otp: otp.trim(),
    })

    setResendLoading(false)

    if (response.success) {
      setError("")
      setOtp("")
      setCanRequestNewOtp(false)
      setError(response.message || "OTP generado y enviado correctamente")
      setTimeout(() => setError(""), 3000)
    } else {
      setError(response.message || "Error al solicitar nuevo código")
    }
  }

  const handleResendCode = async () => {
    setError("")
    setOtp("")
    setCanRequestNewOtp(false)
    setStep("login")
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex flex-1 items-center justify-center bg-gradient-to-br from-[var(--color-dove)] to-[var(--color-z-white)] px-4 py-12">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader className="space-y-1 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-z-blue)]">
              <Shield className="h-8 w-8 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-[var(--color-z-blue)]">
              {step === "login" ? "Iniciar Sesión" : "Verificación"}
            </CardTitle>
            <CardDescription>
              {step === "login"
                ? "Ingresa tu RUT y número de serie para continuar"
                : "Ingresa el código de verificación enviado a tu correo"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant={error.includes("correctamente") ? "default" : "destructive"} className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {step === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="rut" className="flex items-center gap-2">
                    <IdCard className="h-4 w-4 text-[#91bfe3]" />
                    RUT
                  </Label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91bfe3]">
                      <IdCard className="h-4 w-4" />
                    </div>
                    <Input
                      id="rut"
                      placeholder="12.345.678-9"
                      value={rut}
                      onChange={(e) => handleRutChange(e.target.value)}
                      disabled={loading}
                      maxLength={12}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="numeroSerie" className="flex items-center gap-2">
                    <Key className="h-4 w-4 text-[#91bfe3]" />
                    Número de Serie
                  </Label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91bfe3]">
                      <Key className="h-4 w-4" />
                    </div>
                    <Input
                      id="numeroSerie"
                      placeholder="Ingresa tu número de serie"
                      value={numeroSerie}
                      onChange={(e) => setNumeroSerie(e.target.value)}
                      disabled={loading}
                      className="pl-10"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full bg-[var(--color-z-blue)] hover:bg-[var(--color-z-blue-dark)]"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    "Continuar"
                  )}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="otp" className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-[#91bfe3]" />
                    Código de Verificación
                  </Label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91bfe3]">
                      <Mail className="h-4 w-4" />
                    </div>
                    <Input
                      id="otp"
                      placeholder="Ingresa el código"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      disabled={loading}
                      maxLength={6}
                      className="pl-10"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full bg-[var(--color-z-blue)] hover:bg-[var(--color-z-blue-dark)]"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verificando...
                    </>
                  ) : (
                    "Verificar"
                  )}
                </Button>
                {canRequestNewOtp ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full bg-transparent"
                    onClick={handleRequestNewOtp}
                    disabled={resendLoading}
                  >
                    {resendLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Enviando...
                      </>
                    ) : (
                      "Solicitar nuevo código"
                    )}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full bg-transparent"
                    onClick={handleResendCode}
                    disabled={loading}
                  >
                    Volver al inicio
                  </Button>
                )}
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
