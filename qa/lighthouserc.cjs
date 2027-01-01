module.exports = {ci:{
  collect:{
    url:["http://127.0.0.1:3096/","http://127.0.0.1:3096/shop","http://127.0.0.1:3096/product?slug=qa-document"],
    numberOfRuns:1,
    settings:{chromeFlags:"--headless --disable-dev-shm-usage",onlyCategories:["performance","accessibility","seo"]}
  },
  assert:{assertions:{
    "categories:performance":["warn",{minScore:0.75}],
    "categories:accessibility":["error",{minScore:0.85}],
    "categories:seo":["error",{minScore:0.8}]
  }},
  upload:{target:"filesystem",outputDir:".lighthouseci/reports"}
}};
