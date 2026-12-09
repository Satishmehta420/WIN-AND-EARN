WIN AND EARN — PWA PACKAGE

1) GitHub par ek naya repository banayein.
2) Is ZIP ke andar ka poora content repository ke ROOT mein upload karein (folder WIN-AND-EARN-PWA ko as a nested folder upload na karein).
3) GitHub repository → Settings → Pages → Deploy from a branch → main → /(root) → Save.
4) Pages ka HTTPS link kholein. User app ke liye index.html kholein; Admin app ke liye admin.html kholein.
5) Android Chrome menu (⋮) → Install app / Add to Home screen. Dono pages ko alag-alag install karein.

User app ka icon W hai; Admin app ka icon shield/A hai. Dono manifests alag hain. Shared service worker same root scope par hai, lekin app IDs, names, start URLs aur icons alag hain.

IMPORTANT SECURITY: Admin app ka alag icon ya PWA install hona admin access ko secure nahi banata. Supabase RLS policies aur admin role checks ko database par sahi configure rakhein. Public frontend mein kabhi service_role/secret key na rakhein.

GitHub Pages HTTPS provide karta hai; PWA install ke liye HTTPS zaroori hai.
