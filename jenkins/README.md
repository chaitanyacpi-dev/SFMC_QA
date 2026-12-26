# Jenkins CI

Jenkins runs on this PC as your own Windows user: http://localhost:8080 (not reachable from other machines).
The pipeline is the [Jenkinsfile](../Jenkinsfile) in the project root.

## Use

| Task | How |
|---|---|
| Install (first time only) | `powershell -ExecutionPolicy Bypass -File jenkins\setup.ps1` |
| Start, for example after a restart | `powershell -ExecutionPolicy Bypass -File jenkins\start.ps1` |
| Log in | user `admin`; the password is in `%USERPROFILE%\Jenkins\home\admin-password.txt` |
| Run tests | job SFMC_QA > **Build with Parameters** > choose `SUITE` |
| Stop | open http://localhost:8080/exit and confirm |

`admin-password.txt` is only read at the first start. If you change the password in Jenkins, the file no longer applies.

After the first push of the Jenkinsfile (or a reinstall), click **Build Now** once: Jenkins reads the `SUITE` choices and
the 5-minute GitHub check from the Jenkinsfile during that build.

## What a build does

Jenkins checks GitHub (`main`) every 5 minutes and builds when there is a new commit, while it is running.

| SUITE | Runs |
|---|---|
| `auto` (default, used for new commits) | unit tests; also smoke if `07_Automation` or the Jenkinsfile changed |
| `none` | unit tests only, no Salesforce |
| `smoke` | unit tests + smoke set |
| `regression` | unit tests + all UI tests |

Each build keeps the test results, the Playwright report and the execution report. Red = tests failed;
yellow = tests passed but the execution report was not published.

## Good to know

- **Login:** builds use the project's `.env` and `07_Automation\.auth\state.json` in place; nothing is copied. If a
  build says Salesforce asks for a verification code, run `npm.cmd run login` in `07_Automation`.
- **Do not run a smoke or regression build during a manual run or a local automation run:** they share one org and user.
- **Test data:** every smoke or regression build creates QA_ records. Run the cleanup from time to time.
- **Reports:** Jenkins runs stay in Jenkins. They are not added to `06_Reports/history`, the log of 30 executions.
- **GitHub access** uses the Git login already saved in Windows, so Jenkins stores no token.
- Files: `%USERPROFILE%\Jenkins` (Java, Jenkins, `home` with settings and builds). Logs: `jenkins.err.log` there.
