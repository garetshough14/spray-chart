import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import logo from "@/branding/FieldIQ logo with baseball design.png";
import styles from "./page.module.css";

export default async function Home() {
  const user = await getSessionUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <Image className={styles.logo} src={logo} alt="FieldIQ logo" priority />
        <p className={styles.kicker}>Spray Chart Platform</p>
        <h1>Baseball Decisions Backed by Ball-Flight Data</h1>
        <p className={styles.description}>
          Build player tendencies, defensive alignments, and matchup insights from
          clean spray chart visualizations.
        </p>
        <div className={styles.ctas}>
          <Link className={styles.primaryBtn} href="/login">
            Sign in
          </Link>
          <Link className={styles.secondaryBtn} href="/register">
            Create account
          </Link>
        </div>
      </section>
    </main>
  );
}
