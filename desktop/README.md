# Amar School — Windows `.exe` Desktop App (Electron)

এই ফোল্ডারে আপনার ওয়েবসাইটের (`https://schoolsbd.vercel.app`) জন্য **Electron** ভিত্তিক Windows `.exe` সফটওয়্যারের সম্পূর্ণ সেটআপ রয়েছে। এতে ওয়েবসাইটে কোনো আপডেট দিলে সফটওয়্যারেও সাথে সাথে তা আপডেট হয়ে যাবে।

## পদ্ধতি ১: সবচেয়ে সহজ উপায় (GitHub Actions — নিজের পিসিতে কিছু ইনস্টল করা লাগবে না)

1. প্রজেক্টটি **GitHub**-এ পুশ (আপলোড) করুন।
2. GitHub রিপোজিটরির **Actions** ট্যাবে যান।
3. বাম পাশ থেকে **Build Windows Desktop EXE** সিলেক্ট করুন।
4. ডান পাশের **Run workflow** বাটনে ক্লিক করুন।
5. ৩–৪ মিনিট পর কাজ শেষ হলে নিচের **Artifacts** সেকশন থেকে **`Amar-School-Windows-EXE`** ডাউনলোড করুন।
6. জিপ ফাইলটি খুলে ভেতরে দুইটি `.exe` ফাইল পাবেন:
   - **`Amar School-1.0.0-x64.exe`** — কম্পিউটারে ইনস্টল করার জন্য (Desktop আইকনসহ)।
   - **`Amar School-1.0.0-Portable.exe`** — ইনস্টল ছাড়াই সরাসরি চালানোর জন্য।

## পদ্ধতি ২: নিজের Windows কম্পিউটারে তৈরি করা

1. পিসিতে **Node.js (LTS)** ইনস্টল করুন: https://nodejs.org
2. এই `desktop` ফোল্ডারে Command Prompt / Terminal খুলুন।
3. নিচের দুইটি কমান্ড একে একে চালান:

```bash
npm install
npm run build:win
```

4. তৈরি হওয়া `.exe` ফাইলগুলো **`desktop/dist/`** ফোল্ডারের ভেতরে পাওয়া যাবে।

## কিবোর্ড শর্টকাট
- `F5` বা `Ctrl + R` — পেজ রিলোড
- `Ctrl + P` — প্রিন্ট
- `Ctrl + +` / `Ctrl + -` / `Ctrl + 0` — জুম ইন / আউট / রিসেট
- `F11` — ফুলস্ক্রিন
- `Alt + Home` — হোমপেজে ফিরে যাওয়া
