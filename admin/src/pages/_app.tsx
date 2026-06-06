import type { AppProps } from 'next/app'
import '../styles/globals.css'
import Head from 'next/head'

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Head>
        <title>TextPlus Admin Panel Gateway</title>
        <meta name="description" content="Premium Analytics, virtual number provisioner, and user moderation dashboard console." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="https://api.dicebear.com/7.x/bottts/svg?seed=Admin" />
      </Head>
      <Component {...pageProps} />
    </>
  )
}
