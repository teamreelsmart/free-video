# Vercel Hosting Guide (Step-by-Step)

Is project ko Vercel par host karna bahut aasaan hai. Isme frontend (`public/`) aur ek serverless backend (`api/extract.js`) hai, jisse aapka `FAP_API_TOKEN` bilkul safe rehta hai aur browser me expose nahi hota.

---

## Method 1: GitHub + Vercel Dashboard (Sabse Easy)

1. **GitHub par code push karein**
   - `video-extractor-web` folder ko ek naye GitHub repository me push karein.
   - Yaad rakhein `.env` file ko commit **na** karein (already `.gitignore` me hai).

2. **Vercel par project import karein**
   - [vercel.com](https://vercel.com) par login karein.
   - **Add New... → Project** par click karein.
   - Apna GitHub repository select karke **Import** karein.

3. **Build & Output Settings**
   - **Framework Preset**: `Other` (default rehne dein)
   - **Root Directory**: Agar repo ke andar `video-extractor-web` subfolder hai to usse select karein, warna `./` rehne dein.
   - Build command khali chhod dein (koi build step nahi chahiye).

4. **Environment Variable Add Karein (Zaroori!)**
   - **Environment Variables** section kholein.
   - Name: `FAP_API_TOKEN`
   - Value: Apna actual API token paste karein (jo `api.apipanel.in` se mila hai).
   - **Add** par click karein.

5. **Deploy Karein**
   - **Deploy** button par click karein.
   - Kuch seconds me aapko live URL mil jayega (jaise `https://your-app.vercel.app`).

---

## Method 2: Vercel CLI se Direct Deploy (Terminal se)

Agar aap bina GitHub ke direct terminal se deploy karna chahte hain:

```bash
cd video-extractor-web
npm i -g vercel
vercel login
vercel
```

Phir Environment Variable add karein aur production deploy karein:

```bash
vercel env add FAP_API_TOKEN
vercel --prod
```

---

## Local Testing (Optional)

Apne system par test karne ke liye:

```bash
cd video-extractor-web
FAP_API_TOKEN="YOUR_TOKEN" pnpm dev
```

Phir browser me `http://localhost:3000` kholein.

---

## Important Notes
- **Token Security**: Aapka token sirf `api/extract.js` (Vercel Serverless Function) me server-side par use hota hai, frontend par nahi.
- **Timeout**: `vercel.json` me `maxDuration: 60` set hai (Vercel Hobby plan ka maximum 60 seconds hota hai). Agar aap Vercel Pro par hain to isse `120` kar sakte hain.
- **Signed Links**: API se jo `.m3u8` stream links milte hain wo signed hote hain aur kuch time baad expire ho jaate hain. Expire hone par URL dobara extract karein.
