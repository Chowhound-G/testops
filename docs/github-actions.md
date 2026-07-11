# Send Playwright results to TestOps

Configure Playwright to write its JSON report to `playwright-report.json`:

```ts
reporter: [["json", { outputFile: "playwright-report.json" }]]
```

Add `TESTOPS_TOKEN` to the GitHub repository's Actions secrets. For local development, TestOps accepts `testops-local-token`; use a strong `TESTOPS_INGEST_TOKEN` in hosted environments.

Add this step after the Playwright test step:

```yaml
- name: Send results to TestOps
  if: always()
  run: |
    curl --fail-with-body \
      --request POST \
      --header "Authorization: Bearer ${{ secrets.TESTOPS_TOKEN }}" \
      --header "Content-Type: application/json" \
      --data-binary @playwright-report.json \
      "${{ vars.TESTOPS_URL }}/api/ingest/playwright?projectId=wenxuan-web"
```

Set the repository variable `TESTOPS_URL` to the deployed TestOps origin without a trailing slash.
