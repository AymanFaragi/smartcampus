pipeline {
    agent any

    triggers {
        githubPush()
        pollSCM('H/5 * * * *')
    }

    tools {
        // Nom de l'outil dans Administrer Jenkins > Tools
        maven 'Maven3'
    }

    environment {
        NODE_VERSION = '24.24.0'
        TF_VERSION = '1.17.3'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        // Installe Node et Terraform au premier passage seulement
        stage('Outils') {
            steps {
                sh '''
                    node_dir="$HOME/.ci-tools/node-$NODE_VERSION"
                    if [ ! -x "$node_dir/bin/node" ]; then
                        archive="node-v$NODE_VERSION-linux-x64.tar.gz"
                        url="https://nodejs.org/dist/v$NODE_VERSION"
                        curl -fsSLO "$url/$archive"
                        curl -fsSL "$url/SHASUMS256.txt" | grep " $archive$" | sha256sum -c -
                        mkdir -p "$node_dir"
                        tar -xzf "$archive" -C "$node_dir" --strip-components=1
                        rm "$archive"
                    fi
                '''
                sh '''
                    tf_dir="$HOME/.ci-tools/terraform-$TF_VERSION"
                    if [ ! -x "$tf_dir/terraform" ]; then
                        archive="terraform_${TF_VERSION}_linux_amd64.zip"
                        url="https://releases.hashicorp.com/terraform/$TF_VERSION"
                        curl -fsSLO "$url/$archive"
                        curl -fsSL "$url/terraform_${TF_VERSION}_SHA256SUMS" | grep " $archive$" | sha256sum -c -
                        mkdir -p "$tf_dir"
                        unzip -oq "$archive" terraform -d "$tf_dir"
                        rm "$archive"
                    fi
                '''
            }
        }

        stage('Build') {
            steps {
                sh 'mvn -B clean package -DskipTests'
            }
        }

        stage('Test') {
            steps {
                sh 'mvn -B verify'
            }
            post {
                always {
                    junit allowEmptyResults: true, testResults: '**/target/surefire-reports/*.xml'
                }
            }
        }

        stage('Frontend') {
            steps {
                dir('frontend') {
                    sh '''
                        PATH="$HOME/.ci-tools/node-$NODE_VERSION/bin:$PATH"
                        npm ci --no-audit --no-fund
                        npx ng test --watch=false
                        npx ng build
                    '''
                }
            }
        }

        stage('Terraform') {
            steps {
                script {
                    for (dossier in ['infra/terraform', 'infra/terraform-microservices']) {
                        dir(dossier) {
                            sh '$HOME/.ci-tools/terraform-$TF_VERSION/terraform fmt -check -diff -recursive'
                            // Télécharge le provider : on réessaie si le réseau coupe
                            retry(3) {
                                sh '$HOME/.ci-tools/terraform-$TF_VERSION/terraform init -backend=false -input=false -no-color'
                            }
                            sh '$HOME/.ci-tools/terraform-$TF_VERSION/terraform validate -no-color'
                        }
                    }
                }
            }
        }
    }

    post {
        success {
            archiveArtifacts artifacts: '*-service/target/*.jar, api-gateway/target/*.jar', fingerprint: true
        }
    }
}
