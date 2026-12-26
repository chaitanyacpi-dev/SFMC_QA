// Copied by setup.ps1 to JENKINS_HOME/init.groovy.d; runs at every start and changes only what is missing.
import hudson.security.*
import hudson.security.csrf.DefaultCrumbIssuer
import hudson.slaves.EnvironmentVariablesNodeProperty
import jenkins.model.*
import jenkins.security.ResourceDomainConfiguration

def j = Jenkins.get()

if (!(j.securityRealm instanceof HudsonPrivateSecurityRealm)) {
  def realm = new HudsonPrivateSecurityRealm(false) // no self sign-up
  realm.createAccount('admin', new File(j.rootDir, 'admin-password.txt').text.trim())
  j.securityRealm = realm
  def auth = new FullControlOnceLoggedInAuthorizationStrategy()
  auth.allowAnonymousRead = false
  j.authorizationStrategy = auth
  j.crumbIssuer = new DefaultCrumbIssuer(true)
}

j.numExecutors = 1
JenkinsLocationConfiguration.get().url = 'http://localhost:8080/'
// Archived HTML reports are served from the other host name, so their JavaScript works.
ResourceDomainConfiguration.get().url = 'http://127.0.0.1:8080/'

def props = j.globalNodeProperties
props.removeAll(EnvironmentVariablesNodeProperty)
props.add(new EnvironmentVariablesNodeProperty(
  new EnvironmentVariablesNodeProperty.Entry('QA_PROJECT_DIR', System.getenv('QA_PROJECT_DIR'))))

if (!j.getItem('SFMC_QA')) {
  def xml = '''<flow-definition>
  <description>Playwright suite of the SFMC QA project (Jenkinsfile in the repository)</description>
  <definition class="org.jenkinsci.plugins.workflow.cps.CpsScmFlowDefinition">
    <scm class="hudson.plugins.git.GitSCM">
      <configVersion>2</configVersion>
      <userRemoteConfigs><hudson.plugins.git.UserRemoteConfig>
        <url>https://github.com/chaitanyacpi-dev/SFMC_QA.git</url>
      </hudson.plugins.git.UserRemoteConfig></userRemoteConfigs>
      <branches><hudson.plugins.git.BranchSpec><name>*/main</name></hudson.plugins.git.BranchSpec></branches>
    </scm>
    <scriptPath>Jenkinsfile</scriptPath>
    <lightweight>false</lightweight>
  </definition>
</flow-definition>'''
  j.createProjectFromXML('SFMC_QA', new ByteArrayInputStream(xml.getBytes('UTF-8')))
}
j.save()
