npm run build:data
node tools/outline.mjs --all
node tools/check-headers.mjs
npm test > test_errors.md
