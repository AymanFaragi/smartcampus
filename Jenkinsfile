pipeline {
    agent any

    triggers {
        pollSCM('H/5 * * * *')
    }

    tools {
        // Nom de l'outil dans Administrer Jenkins > Tools
        maven 'Maven3'
    }

    environment {
        NODE_VERSION = '24.24.0'
        TF_VERSION = '1.17.3'
        DOCKER_VERSION = '29.3.1'
        BUILDX_VERSION = '0.32.1'
        IMAGES = 'auth-service room-service booking-service incident-service api-gateway frontend'
        IMAGE_VERSION = "1.0.${BUILD_NUMBER}"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        // Installe Node, Terraform et le client Docker au premier passage seulement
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
                sh '''
                    docker_dir="$HOME/.ci-tools/docker-$DOCKER_VERSION"
                    if [ ! -x "$docker_dir/docker" ]; then
                        archive="docker-$DOCKER_VERSION.tgz"
                        curl -fsSLO "https://download.docker.com/linux/static/stable/x86_64/$archive"
                        mkdir -p "$docker_dir"
                        tar -xzf "$archive" -C "$docker_dir" --strip-components=1 docker/docker
                        rm "$archive"
                    fi
                '''
                sh '''
                    plugin="$HOME/.docker/cli-plugins/docker-buildx"
                    file="buildx-v$BUILDX_VERSION.linux-amd64"
                    if [ ! -x "$plugin" ]; then
                        url="https://github.com/docker/buildx/releases/download/v$BUILDX_VERSION"
                        curl -fsSLO "$url/$file"
                        curl -fsSL "$url/checksums.txt" | grep "$file$" | sha256sum -c -
                        mkdir -p "$(dirname "$plugin")"
                        mv "$file" "$plugin"
                        chmod +x "$plugin"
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
                dir('infra/terraform') {
                    sh '$HOME/.ci-tools/terraform-$TF_VERSION/terraform fmt -check -diff -recursive'
                    // Télécharge le provider Docker : on réessaie si le réseau coupe
                    retry(3) {
                        sh '$HOME/.ci-tools/terraform-$TF_VERSION/terraform init -backend=false -input=false -no-color'
                    }
                    sh '$HOME/.ci-tools/terraform-$TF_VERSION/terraform validate -no-color'
                }
            }
        }

        stage('Images') {
            steps {
                sh '''
                    PATH="$HOME/.ci-tools/docker-$DOCKER_VERSION:$PATH"
                    for name in $IMAGES; do
                        if [ "$name" = frontend ]; then
                            docker build -t "smartcampus-$name:$IMAGE_VERSION" frontend
                        else
                            docker build -t "smartcampus-$name:$IMAGE_VERSION" --build-arg SERVICE="$name" .
                        fi
                    done
                '''
            }
        }

        // Atteint seulement si toutes les étapes précédentes, tests compris, ont réussi
        stage('Docker Hub') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'docker-hub',
                        usernameVariable: 'HUB_USER', passwordVariable: 'HUB_TOKEN')]) {
                    retry(3) {
                        sh '''
                            PATH="$HOME/.ci-tools/docker-$DOCKER_VERSION:$PATH"
                            export DOCKER_CONFIG="$(mktemp -d)"
                            trap 'rm -rf "$DOCKER_CONFIG"' EXIT
                            echo "$HUB_TOKEN" | docker login -u "$HUB_USER" --password-stdin
                            for name in $IMAGES; do
                                for tag in "$IMAGE_VERSION" latest; do
                                    docker tag "smartcampus-$name:$IMAGE_VERSION" "$HUB_USER/smartcampus-$name:$tag"
                                    docker push -q "$HUB_USER/smartcampus-$name:$tag"
                                done
                            done
                            # Une fois publiées, on ne garde que « latest » sur le poste
                            for name in $IMAGES; do
                                docker image rm "smartcampus-$name:$IMAGE_VERSION" "$HUB_USER/smartcampus-$name:$IMAGE_VERSION"
                            done
                        '''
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
