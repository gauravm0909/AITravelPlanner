import { NextResponse } from "next/server";
import { connection } from "next/server";

export async function GET() {
  await connection();
  const openaiConfigured = Boolean(process.env.OPENAI_API_KEY?.trim());
  const googleMapsClientConfigured = Boolean(
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()
  );
  const googleMapsServerConfigured = Boolean(
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()
  );

  return NextResponse.json({
    ok: true,
    openaiConfigured,
    googleMapsClientConfigured,
    googleMapsServerConfigured,
  });
}
